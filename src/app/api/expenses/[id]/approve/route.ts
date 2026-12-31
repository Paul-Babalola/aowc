import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";
import { PERMISSIONS, hasPermission } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db/client";
import { sendNotification } from "@/lib/db/notify";

const schema = z.object({
  action: z.enum(["submit", "approve", "reject"]),
  note: z.string().optional().nullable(),
});

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;
  const { id } = await params;

  const expense = await prisma.expenseRequest.findFirst({
    where: { id, organizationId: ctx.organizationId },
    select: {
      id: true, title: true, amount: true, currency: true, category: true,
      status: true, submittedById: true,
    },
  });
  if (!expense) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await req.json().catch(() => ({}));
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const { action, note } = parsed.data;
  const isManager = hasPermission(ctx, PERMISSIONS.MEMBERS_REMOVE);

  let updated;

  if (action === "submit") {
    if (expense.submittedById !== ctx.userId) {
      return NextResponse.json({ error: "Only the submitter can submit" }, { status: 403 });
    }
    if (expense.status !== "DRAFT") {
      return NextResponse.json({ error: "Expense is not in DRAFT status" }, { status: 400 });
    }
    updated = await prisma.expenseRequest.update({
      where: { id },
      data: { status: "SUBMITTED" },
    });
    // Notify managers — filter by canonical MEMBERS_REMOVE permission
    const allMembers = await prisma.organizationMember.findMany({
      where: { organizationId: ctx.organizationId, status: "ACTIVE" },
      select: { userId: true, role: { select: { permissions: true } } },
    });
    const managerUserIds = allMembers
      .filter((m) => {
        const perms = (m.role.permissions as string[]) ?? [];
        return perms.includes("*") || perms.includes(PERMISSIONS.MEMBERS_REMOVE);
      })
      .map((m) => m.userId);
    await Promise.allSettled(
      managerUserIds.map((uid) =>
        sendNotification({
          organizationId: ctx.organizationId,
          recipientId: uid,
          senderId: ctx.userId,
          type: "expense_submitted",
          title: `New expense submitted: ${expense.title}`,
          body: `${String(expense.amount)} ${expense.currency} — ${expense.category}`,
          link: `/expenses`,
        })
      )
    );
  } else if (action === "approve") {
    if (!isManager) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    // Prevent self-approval
    if (expense.submittedById === ctx.userId) {
      return NextResponse.json({ error: "Cannot approve your own expense" }, { status: 403 });
    }
    if (expense.status !== "SUBMITTED") {
      return NextResponse.json({ error: "Expense is not in SUBMITTED status" }, { status: 400 });
    }
    updated = await prisma.expenseRequest.update({
      where: { id },
      data: { status: "APPROVED", approvedById: ctx.userId, approvedAt: new Date() },
    });
    await sendNotification({
      organizationId: ctx.organizationId,
      recipientId: expense.submittedById,
      senderId: ctx.userId,
      type: "expense_approved",
      title: `Expense approved: ${expense.title}`,
      link: `/expenses`,
    });
  } else {
    if (!isManager) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    // Prevent self-rejection too
    if (expense.submittedById === ctx.userId) {
      return NextResponse.json({ error: "Cannot reject your own expense" }, { status: 403 });
    }
    if (expense.status !== "SUBMITTED") {
      return NextResponse.json({ error: "Expense is not in SUBMITTED status" }, { status: 400 });
    }
    updated = await prisma.expenseRequest.update({
      where: { id },
      data: { status: "REJECTED", rejectedAt: new Date(), rejectionNote: note ?? null },
    });
    await sendNotification({
      organizationId: ctx.organizationId,
      recipientId: expense.submittedById,
      senderId: ctx.userId,
      type: "expense_rejected",
      title: `Expense rejected: ${expense.title}`,
      body: note ?? undefined,
      link: `/expenses`,
    });
  }

  return NextResponse.json(updated);
}

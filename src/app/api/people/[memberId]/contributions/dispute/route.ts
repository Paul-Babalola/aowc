import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";
import { prisma } from "@/lib/db/client";
import { sendNotification } from "@/lib/db/notify";

const schema = z.object({
  taskId: z.string().min(1),
  role: z.enum(["OWNER", "CONTRIBUTOR"]),
  reason: z.string().min(1),
});

export async function POST(req: NextRequest, { params }: { params: Promise<{ memberId: string }> }) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;
  const { memberId } = await params;

  const member = await prisma.organizationMember.findFirst({
    where: { id: memberId, organizationId: ctx.organizationId },
    select: { id: true, userId: true },
  });
  if (!member) return NextResponse.json({ error: "Not found" }, { status: 404 });

  // Only the member themselves can dispute their own records
  if (member.userId !== ctx.userId) {
    return NextResponse.json({ error: "You can only dispute your own contribution records" }, { status: 403 });
  }

  const body = await req.json().catch(() => ({}));
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const { taskId, role, reason } = parsed.data;

  // Record dispute in audit log
  await prisma.auditLog.create({
    data: {
      organizationId: ctx.organizationId,
      actorId: ctx.userId,
      action: "contribution_dispute",
      resourceType: "Task",
      resourceId: taskId,
      reason: `[${role}] ${reason}`,
    },
  });

  // Notify org admins
  const admins = await prisma.organizationMember.findMany({
    where: {
      organizationId: ctx.organizationId,
      status: "ACTIVE",
      role: { permissions: { array_contains: ["MANAGE_MEMBERS"] } },
    },
    select: { userId: true },
  });

  // Also notify users with wildcard permission
  const superAdmins = await prisma.organizationMember.findMany({
    where: {
      organizationId: ctx.organizationId,
      status: "ACTIVE",
      role: { permissions: { array_contains: ["*"] } },
    },
    select: { userId: true },
  });

  const adminIds = [...new Set([...admins, ...superAdmins].map((a) => a.userId))];

  for (const adminId of adminIds) {
    void sendNotification({
      organizationId: ctx.organizationId,
      recipientId: adminId,
      senderId: ctx.userId,
      type: "contribution_dispute",
      title: "Contribution record disputed",
      body: `A member has disputed a ${role.toLowerCase()} contribution record. Reason: ${reason}`,
      link: `/people/${memberId}`,
    });
  }

  return NextResponse.json({ ok: true });
}

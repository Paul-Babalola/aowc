import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";
import { prisma } from "@/lib/db/client";

const patchSchema = z.object({
  title: z.string().min(1).optional(),
  amount: z.number().positive().optional(),
  currency: z.string().optional(),
  category: z.string().optional(),
  description: z.string().optional().nullable(),
  projectId: z.string().optional().nullable(),
  receiptUrl: z.string().optional().nullable(),
});

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;
  const { id } = await params;

  const expense = await prisma.expenseRequest.findFirst({
    where: { id, organizationId: ctx.organizationId },
    include: { project: { select: { id: true, name: true } } },
  });
  if (!expense) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const perms = ctx.permissions;
  const isManager = perms.includes("*") || perms.includes("MANAGE_MEMBERS");
  if (!isManager && expense.submittedById !== ctx.userId) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  return NextResponse.json(expense);
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;
  const { id } = await params;

  const expense = await prisma.expenseRequest.findFirst({
    where: { id, organizationId: ctx.organizationId },
  });
  if (!expense) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (expense.submittedById !== ctx.userId) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  if (expense.status !== "DRAFT") return NextResponse.json({ error: "Only DRAFT expenses can be edited" }, { status: 400 });

  const body = await req.json().catch(() => ({}));
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const updated = await prisma.expenseRequest.update({
    where: { id },
    data: parsed.data,
  });
  return NextResponse.json(updated);
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;
  const { id } = await params;

  const expense = await prisma.expenseRequest.findFirst({
    where: { id, organizationId: ctx.organizationId },
  });
  if (!expense) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (expense.submittedById !== ctx.userId) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  if (expense.status !== "DRAFT") return NextResponse.json({ error: "Only DRAFT expenses can be deleted" }, { status: 400 });

  await prisma.expenseRequest.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";
import { PERMISSIONS, hasPermission } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db/client";

const createSchema = z.object({
  title: z.string().min(1),
  amount: z.number().positive(),
  currency: z.string().default("USD"),
  category: z.string().min(1),
  description: z.string().optional().nullable(),
  projectId: z.string().optional().nullable(),
  receiptUrl: z.string().url().optional().nullable(),
});

export async function GET(req: NextRequest) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;

  const { searchParams } = req.nextUrl;
  const statusFilter = searchParams.get("status");
  const projectId = searchParams.get("projectId");

  const isManager = hasPermission(ctx, PERMISSIONS.MEMBERS_REMOVE);

  const where: Record<string, unknown> = { organizationId: ctx.organizationId };

  if (!isManager) {
    // Contributors only see their own expenses
    where.submittedById = ctx.userId;
  } else if (statusFilter) {
    where.status = statusFilter;
  }

  if (projectId) where.projectId = projectId;

  const expenses = await prisma.expenseRequest.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: 100,
    include: {
      project: { select: { id: true, name: true } },
    },
  });
  return NextResponse.json(expenses);
}

export async function POST(req: NextRequest) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;

  const body = await req.json().catch(() => ({}));
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const expense = await prisma.expenseRequest.create({
    data: {
      organizationId: ctx.organizationId,
      submittedById: ctx.userId,
      title: parsed.data.title,
      amount: parsed.data.amount,
      currency: parsed.data.currency,
      category: parsed.data.category,
      description: parsed.data.description ?? null,
      projectId: parsed.data.projectId ?? null,
      receiptUrl: parsed.data.receiptUrl ?? null,
    },
  });
  return NextResponse.json(expense, { status: 201 });
}

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;
  const { id: projectId } = await params;

  const project = await prisma.project.findFirst({
    where: { id: projectId, organizationId: ctx.organizationId },
    select: { id: true, estimatedBudget: true, currency: true },
  });
  if (!project) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const entries = await prisma.budgetEntry.findMany({
    where: { projectId },
    orderBy: { date: "desc" },
  });
  return NextResponse.json({ project, entries });
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;
  const { id: projectId } = await params;

  const project = await prisma.project.findFirst({ where: { id: projectId, organizationId: ctx.organizationId } });
  if (!project) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await req.json();
  if (!body.amount || !body.category) return NextResponse.json({ error: "amount and category required" }, { status: 400 });

  const entry = await prisma.budgetEntry.create({
    data: {
      projectId,
      category: body.category,
      description: body.description || null,
      amount: body.amount,
      type: body.type || "SPENT",
      date: body.date ? new Date(body.date) : new Date(),
      recordedById: ctx.userId,
    },
  });
  return NextResponse.json(entry, { status: 201 });
}

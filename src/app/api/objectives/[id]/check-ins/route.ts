import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";
import { prisma } from "@/lib/db/client";

const schema = z.object({
  quarter: z.number().int().min(1).max(4),
  year: z.number().int().min(2020).max(2100),
  summary: z.string().optional().nullable(),
  confidence: z.number().int().min(1).max(10).optional().nullable(),
});

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;
  const { id } = await params;

  const obj = await prisma.objective.findFirst({
    where: { id, organizationId: ctx.organizationId },
    select: { id: true },
  });
  if (!obj) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const checkIns = await prisma.oKRCheckIn.findMany({
    where: { objectiveId: id },
    orderBy: [{ year: "desc" }, { quarter: "desc" }],
  });
  return NextResponse.json(checkIns);
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;
  const { id } = await params;

  const obj = await prisma.objective.findFirst({
    where: { id, organizationId: ctx.organizationId },
    select: { id: true },
  });
  if (!obj) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await req.json().catch(() => ({}));
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const checkIn = await prisma.oKRCheckIn.create({
    data: {
      objectiveId: id,
      quarter: parsed.data.quarter,
      year: parsed.data.year,
      summary: parsed.data.summary ?? null,
      confidence: parsed.data.confidence ?? null,
      createdById: ctx.userId,
    },
  });
  return NextResponse.json(checkIn, { status: 201 });
}

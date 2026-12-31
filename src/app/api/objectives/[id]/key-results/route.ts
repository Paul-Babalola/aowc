import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";
import { prisma } from "@/lib/db/client";

const createSchema = z.object({
  title: z.string().min(1).max(200),
  targetValue: z.number().positive(),
  currentValue: z.number().default(0),
  unit: z.string().max(50).optional(),
});

const updateSchema = z.object({
  id: z.string(),
  currentValue: z.number().optional(),
  status: z.enum(["ON_TRACK", "AT_RISK", "BEHIND", "ACHIEVED"]).optional(),
});

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function GET(_req: NextRequest, { params }: RouteParams) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;

  const { id } = await params;

  const obj = await prisma.objective.findFirst({
    where: { id, organizationId: ctx.organizationId },
    select: { id: true },
  });
  if (!obj) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const keyResults = await prisma.keyResult.findMany({
    where: { objectiveId: id },
    orderBy: { createdAt: "asc" },
  });

  return NextResponse.json({ keyResults });
}

export async function POST(req: NextRequest, { params }: RouteParams) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;

  const { id } = await params;

  const obj = await prisma.objective.findFirst({
    where: { id, organizationId: ctx.organizationId },
    select: { id: true },
  });
  if (!obj) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await req.json();
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 422 });

  const kr = await prisma.keyResult.create({
    data: {
      objectiveId: id,
      title: parsed.data.title,
      targetValue: parsed.data.targetValue,
      currentValue: parsed.data.currentValue,
      unit: parsed.data.unit,
    },
  });

  return NextResponse.json({ keyResult: kr }, { status: 201 });
}

export async function PATCH(req: NextRequest, { params }: RouteParams) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;

  const { id } = await params;

  const obj = await prisma.objective.findFirst({
    where: { id, organizationId: ctx.organizationId },
    select: { id: true },
  });
  if (!obj) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await req.json();
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 422 });

  const kr = await prisma.keyResult.update({
    where: { id: parsed.data.id, objectiveId: id },
    data: {
      ...(parsed.data.currentValue !== undefined && { currentValue: parsed.data.currentValue }),
      ...(parsed.data.status && { status: parsed.data.status }),
    },
  });

  return NextResponse.json({ keyResult: kr });
}

export async function DELETE(req: NextRequest, { params }: RouteParams) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;

  const { id } = await params;
  const { searchParams } = new URL(req.url);
  const krId = searchParams.get("krId");
  if (!krId) return NextResponse.json({ error: "krId required" }, { status: 400 });

  const obj = await prisma.objective.findFirst({
    where: { id, organizationId: ctx.organizationId },
    select: { id: true },
  });
  if (!obj) return NextResponse.json({ error: "Not found" }, { status: 404 });

  await prisma.keyResult.delete({ where: { id: krId, objectiveId: id } });
  return NextResponse.json({ ok: true });
}

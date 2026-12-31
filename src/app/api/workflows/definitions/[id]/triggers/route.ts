import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";
import { prisma } from "@/lib/db/client";

const createSchema = z.object({
  eventType: z.enum([
    "task.created",
    "task.completed",
    "proposal.submitted",
    "proposal.approved",
    "project.created",
    "project.completed",
  ]),
  conditions: z
    .array(z.object({ field: z.string(), operator: z.string(), value: z.string() }))
    .default([]),
  isActive: z.boolean().default(true),
});

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;
  const { id } = await params;
  const def = await prisma.workflowDefinition.findFirst({
    where: { id, organizationId: ctx.organizationId },
  });
  if (!def) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const triggers = await prisma.workflowTrigger.findMany({ where: { definitionId: id } });
  return NextResponse.json(triggers);
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;
  const { id } = await params;
  const def = await prisma.workflowDefinition.findFirst({
    where: { id, organizationId: ctx.organizationId },
  });
  if (!def) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const body = await req.json().catch(() => ({}));
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  const trigger = await prisma.workflowTrigger.create({
    data: { definitionId: id, ...parsed.data },
  });
  return NextResponse.json(trigger, { status: 201 });
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  const triggerId = body.triggerId as string;
  if (!triggerId) return NextResponse.json({ error: "triggerId required" }, { status: 400 });
  await prisma.workflowTrigger.deleteMany({ where: { id: triggerId, definitionId: id } });
  return NextResponse.json({ ok: true });
}

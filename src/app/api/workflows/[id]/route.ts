import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/client";
import { getOrgOrUnauthorized, isNextResponse } from "@/lib/workflows/get-org";
import { writeAudit } from "@/lib/db/audit";

const updateSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  description: z.string().optional(),
  stepsJson: z.array(z.unknown()).optional(),
  processOwnerId: z.string().optional(),
});

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await getOrgOrUnauthorized();
  if (isNextResponse(ctx)) return ctx;

  const { id } = await params;

  const definition = await prisma.workflowDefinition.findFirst({
    where: { id, organizationId: ctx.organizationId },
    include: {
      _count: { select: { instances: true } },
    },
  });

  if (!definition) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return NextResponse.json({ definition });
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await getOrgOrUnauthorized();
  if (isNextResponse(ctx)) return ctx;

  const { id } = await params;

  const existing = await prisma.workflowDefinition.findFirst({
    where: { id, organizationId: ctx.organizationId },
  });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  if (existing.status === "ARCHIVED") {
    return NextResponse.json({ error: "Cannot edit an archived workflow" }, { status: 400 });
  }

  const body = await req.json().catch(() => null);
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const definition = await prisma.workflowDefinition.update({
    where: { id },
    data: {
      ...(parsed.data.name !== undefined && { name: parsed.data.name }),
      ...(parsed.data.description !== undefined && { description: parsed.data.description }),
      ...(parsed.data.stepsJson !== undefined && { stepsJson: parsed.data.stepsJson as object[] }),
      ...(parsed.data.processOwnerId !== undefined && { processOwnerId: parsed.data.processOwnerId }),
    },
  });

  await writeAudit({
    organizationId: ctx.organizationId,
    actorId: ctx.userId,
    action: "workflow.updated",
    resourceType: "WorkflowDefinition",
    resourceId: id,
    diff: parsed.data,
  });

  return NextResponse.json({ definition });
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await getOrgOrUnauthorized();
  if (isNextResponse(ctx)) return ctx;

  const { id } = await params;

  const existing = await prisma.workflowDefinition.findFirst({
    where: { id, organizationId: ctx.organizationId },
  });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await prisma.workflowDefinition.update({
    where: { id },
    data: { status: "ARCHIVED" },
  });

  await writeAudit({
    organizationId: ctx.organizationId,
    actorId: ctx.userId,
    action: "workflow.archived",
    resourceType: "WorkflowDefinition",
    resourceId: id,
  });

  return NextResponse.json({ ok: true });
}

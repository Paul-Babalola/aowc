import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/client";
import { getOrgOrUnauthorized, isNextResponse } from "@/lib/workflows/get-org";
import { requirePermission, PERMISSIONS } from "@/lib/auth/permissions";
import { writeAudit } from "@/lib/db/audit";
import { advanceInstance } from "@/lib/workflows/engine";

const createSchema = z.object({
  title: z.string().optional(),
  triggerType: z.enum(["MANUAL", "EVENT", "SCHEDULED"]).optional(),
});

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await getOrgOrUnauthorized();
  if (isNextResponse(ctx)) return ctx;

  const { id } = await params;

  const definition = await prisma.workflowDefinition.findFirst({
    where: { id, organizationId: ctx.organizationId },
  });
  if (!definition) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const { searchParams } = new URL(req.url);
  const status = searchParams.get("status") ?? undefined;

  const instances = await prisma.workflowInstance.findMany({
    where: {
      definitionId: id,
      ...(status ? { status: status as "RUNNING" | "PAUSED" | "WAITING_APPROVAL" | "COMPLETED" | "CANCELLED" | "FAILED" } : {}),
    },
    orderBy: { startedAt: "desc" },
    include: {
      _count: { select: { exceptions: true } },
    },
  });

  return NextResponse.json({ instances });
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await getOrgOrUnauthorized();
  if (isNextResponse(ctx)) return ctx;
  const denied = requirePermission(ctx, PERMISSIONS.WORKFLOWS_START);
  if (denied) return denied;

  const { id } = await params;

  const definition = await prisma.workflowDefinition.findFirst({
    where: { id, organizationId: ctx.organizationId, status: "ACTIVE" },
  });
  if (!definition) {
    return NextResponse.json({ error: "Workflow not found or not active" }, { status: 404 });
  }

  const body = await req.json().catch(() => null);
  const parsed = createSchema.safeParse(body ?? {});
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const instance = await prisma.workflowInstance.create({
    data: {
      definitionId: id,
      title: parsed.data.title ?? definition.name,
      triggerType: parsed.data.triggerType ?? "MANUAL",
      triggeredBy: ctx.userId,
    },
  });

  await writeAudit({
    organizationId: ctx.organizationId,
    actorId: ctx.userId,
    action: "workflow.instance.started",
    resourceType: "WorkflowInstance",
    resourceId: instance.id,
    diff: { definitionId: id, title: instance.title },
  });

  // Advance to the first step immediately
  await advanceInstance(instance.id, ctx.userId);

  return NextResponse.json({ instance }, { status: 201 });
}

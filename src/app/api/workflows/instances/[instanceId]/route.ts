import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/client";
import { getOrgOrUnauthorized, isNextResponse } from "@/lib/workflows/get-org";
import { writeAudit } from "@/lib/db/audit";

const actionSchema = z.object({
  action: z.enum(["pause", "resume", "cancel", "complete"]),
  note: z.string().optional(),
});

async function getInstanceForOrg(instanceId: string, organizationId: string) {
  const instance = await prisma.workflowInstance.findFirst({
    where: { id: instanceId },
    include: {
      definition: { select: { id: true, name: true, organizationId: true } },
      _count: { select: { exceptions: true } },
    },
  });
  if (!instance || instance.definition.organizationId !== organizationId) return null;
  return instance;
}

export async function GET(_req: NextRequest, { params }: { params: Promise<{ instanceId: string }> }) {
  const ctx = await getOrgOrUnauthorized();
  if (isNextResponse(ctx)) return ctx;

  const { instanceId } = await params;
  const instance = await getInstanceForOrg(instanceId, ctx.organizationId);
  if (!instance) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const [stepHistory, exceptions] = await Promise.all([
    prisma.workflowStepHistory.findMany({
      where: { instanceId },
      orderBy: { createdAt: "desc" },
    }),
    prisma.workflowException.findMany({
      where: { instanceId },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  return NextResponse.json({ instance, stepHistory, exceptions });
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ instanceId: string }> }) {
  const ctx = await getOrgOrUnauthorized();
  if (isNextResponse(ctx)) return ctx;

  const { instanceId } = await params;
  const instance = await getInstanceForOrg(instanceId, ctx.organizationId);
  if (!instance) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await req.json().catch(() => null);
  const parsed = actionSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const { action, note } = parsed.data;

  const statusMap = {
    pause: "PAUSED",
    resume: "RUNNING",
    cancel: "CANCELLED",
    complete: "COMPLETED",
  } as const;

  const updated = await prisma.workflowInstance.update({
    where: { id: instanceId },
    data: {
      status: statusMap[action],
      ...(action === "complete" || action === "cancel" ? { completedAt: new Date() } : {}),
    },
  });

  await prisma.workflowStepHistory.create({
    data: {
      instanceId,
      stepId: instance.currentStep ?? "system",
      action,
      actorId: ctx.userId,
      note,
    },
  });

  await writeAudit({
    organizationId: ctx.organizationId,
    actorId: ctx.userId,
    action: `workflow.instance.${action}`,
    resourceType: "WorkflowInstance",
    resourceId: instanceId,
    diff: { status: updated.status },
  });

  return NextResponse.json({ instance: updated });
}

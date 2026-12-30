import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/client";
import { getOrgOrUnauthorized, isNextResponse } from "@/lib/workflows/get-org";
import { writeAudit } from "@/lib/db/audit";

const createSchema = z.object({
  type: z.enum(["MISSING_INFO", "REJECTION", "UNAVAILABLE_ASSIGNEE", "OVERDUE", "FAILED_CONDITION", "INTEGRATION_FAILURE"]),
  description: z.string().min(1),
  stepId: z.string().optional(),
  ownerId: z.string().optional(),
  dueDate: z.string().optional(),
});

const resolveSchema = z.object({
  resolution: z.string().min(1),
  status: z.enum(["RESOLVED", "CANCELLED"]).optional(),
});

async function verifyInstanceOrg(instanceId: string, organizationId: string) {
  const instance = await prisma.workflowInstance.findFirst({
    where: { id: instanceId },
    include: { definition: { select: { organizationId: true } } },
  });
  return instance?.definition.organizationId === organizationId ? instance : null;
}

export async function GET(_req: NextRequest, { params }: { params: Promise<{ instanceId: string }> }) {
  const ctx = await getOrgOrUnauthorized();
  if (isNextResponse(ctx)) return ctx;

  const { instanceId } = await params;
  const instance = await verifyInstanceOrg(instanceId, ctx.organizationId);
  if (!instance) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const exceptions = await prisma.workflowException.findMany({
    where: { instanceId },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ exceptions });
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ instanceId: string }> }) {
  const ctx = await getOrgOrUnauthorized();
  if (isNextResponse(ctx)) return ctx;

  const { instanceId } = await params;
  const instance = await verifyInstanceOrg(instanceId, ctx.organizationId);
  if (!instance) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await req.json().catch(() => null);
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const exception = await prisma.workflowException.create({
    data: {
      instanceId,
      type: parsed.data.type,
      description: parsed.data.description,
      stepId: parsed.data.stepId,
      ownerId: parsed.data.ownerId,
      dueDate: parsed.data.dueDate ? new Date(parsed.data.dueDate) : undefined,
    },
  });

  await writeAudit({
    organizationId: ctx.organizationId,
    actorId: ctx.userId,
    action: "workflow.exception.created",
    resourceType: "WorkflowException",
    resourceId: exception.id,
    diff: { type: exception.type, instanceId },
  });

  return NextResponse.json({ exception }, { status: 201 });
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ instanceId: string }> }) {
  const ctx = await getOrgOrUnauthorized();
  if (isNextResponse(ctx)) return ctx;

  const { instanceId } = await params;
  const instance = await verifyInstanceOrg(instanceId, ctx.organizationId);
  if (!instance) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const url = new URL(req.url);
  const exceptionId = url.searchParams.get("exceptionId");
  if (!exceptionId) return NextResponse.json({ error: "exceptionId required" }, { status: 400 });

  const body = await req.json().catch(() => null);
  const parsed = resolveSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const exception = await prisma.workflowException.update({
    where: { id: exceptionId },
    data: {
      resolution: parsed.data.resolution,
      status: parsed.data.status ?? "RESOLVED",
      resolvedAt: new Date(),
    },
  });

  await writeAudit({
    organizationId: ctx.organizationId,
    actorId: ctx.userId,
    action: "workflow.exception.resolved",
    resourceType: "WorkflowException",
    resourceId: exceptionId,
    diff: { resolution: parsed.data.resolution },
  });

  return NextResponse.json({ exception });
}

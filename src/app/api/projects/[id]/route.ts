import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/client";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";
import { writeAudit } from "@/lib/db/audit";
import { fireEventTriggers } from "@/lib/workflows/event-trigger";
import { checkSensitiveAccess } from "@/lib/auth/access-grants";

const updateSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  description: z.string().optional().nullable(),
  status: z.enum(["PLANNING", "ACTIVE", "ON_HOLD", "COMPLETED", "CANCELLED"]).optional(),
  health: z.enum(["ON_TRACK", "AT_RISK", "OFF_TRACK"]).optional(),
  healthNote: z.string().optional().nullable(),
  progress: z.number().int().min(0).max(100).optional(),
  startDate: z.string().datetime({ offset: true }).optional().nullable(),
  targetDate: z.string().datetime({ offset: true }).optional().nullable(),
  estimatedBudget: z.number().optional().nullable(),
  isTemplate: z.boolean().optional(),
});

async function getProject(id: string, organizationId: string) {
  return prisma.project.findFirst({
    where: { id, organizationId },
    include: {
      members: {
        include: {
          member: {
            include: { user: { select: { id: true, name: true, email: true, avatarUrl: true } } },
          },
        },
      },
      milestones: { orderBy: { dueDate: "asc" } },
      _count: { select: { tasks: true, blockers: { where: { resolvedAt: null } } } },
    },
  });
}

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;

  const { id } = await params;
  const project = await getProject(id, ctx.organizationId);
  if (!project) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const allowed = await checkSensitiveAccess(ctx.organizationId, ctx.userId, "project", id);
  if (!allowed) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  return NextResponse.json(project);
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;

  const { id } = await params;
  const project = await prisma.project.findFirst({ where: { id, organizationId: ctx.organizationId } });
  if (!project) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await req.json().catch(() => null);
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const data = parsed.data;
  const updated = await prisma.project.update({
    where: { id },
    data: {
      ...data,
      startDate: data.startDate !== undefined ? (data.startDate ? new Date(data.startDate) : null) : undefined,
      targetDate: data.targetDate !== undefined ? (data.targetDate ? new Date(data.targetDate) : null) : undefined,
    },
  });

  await writeAudit({
    organizationId: ctx.organizationId,
    actorId: ctx.userId,
    action: "project.update",
    resourceType: "Project",
    resourceId: id,
    diff: { before: project, after: data },
    projectId: id,
  });

  if (data.status === "COMPLETED" && project.status !== "COMPLETED") {
    void fireEventTriggers("project.completed", {
      organizationId: ctx.organizationId,
      triggeredBy: ctx.userId,
      projectId: id,
    });
  }

  return NextResponse.json(updated);
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;

  const { id } = await params;
  const project = await prisma.project.findFirst({ where: { id, organizationId: ctx.organizationId } });
  if (!project) return NextResponse.json({ error: "Not found" }, { status: 404 });

  await prisma.project.delete({ where: { id } });

  await writeAudit({
    organizationId: ctx.organizationId,
    actorId: ctx.userId,
    action: "project.delete",
    resourceType: "Project",
    resourceId: id,
    diff: { name: project.name },
    projectId: id,
  });

  return NextResponse.json({ ok: true });
}

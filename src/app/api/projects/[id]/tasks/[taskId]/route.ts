import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/client";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";
import { writeAudit } from "@/lib/db/audit";
import { sendNotification } from "@/lib/db/notify";
import { fireEventTriggers } from "@/lib/workflows/event-trigger";
import { syncProjectProgress } from "@/lib/projects/progress";
import { syncProjectHealth } from "@/lib/projects/health";

export async function GET(_req: NextRequest, { params }: { params: Params }) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;

  const { id, taskId } = await params;

  const task = await prisma.task.findFirst({
    where: { id: taskId, projectId: id, project: { organizationId: ctx.organizationId } },
    include: {
      ownerMember: { include: { user: { select: { id: true, name: true, avatarUrl: true } } } },
      subtasks: { select: { id: true, title: true, status: true, priority: true } },
      dependsOn: { include: { dependsOn: { select: { id: true, title: true, status: true } } } },
      milestone: { select: { id: true, title: true } },
    },
  });

  if (!task) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(task);
}

const updateSchema = z.object({
  title: z.string().min(1).max(500).optional(),
  description: z.string().optional().nullable(),
  status: z.string().optional(),
  priority: z.enum(["CRITICAL", "HIGH", "MEDIUM", "LOW"]).optional(),
  ownerMemberId: z.string().optional().nullable(),
  milestoneId: z.string().optional().nullable(),
  estimatedHours: z.number().optional().nullable(),
  startDate: z.string().datetime({ offset: true }).optional().nullable(),
  dueDate: z.string().datetime({ offset: true }).optional().nullable(),
  completedAt: z.string().datetime({ offset: true }).optional().nullable(),
  position: z.number().int().optional(),
});

type Params = Promise<{ id: string; taskId: string }>;

export async function PATCH(req: NextRequest, { params }: { params: Params }) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;

  const { id, taskId } = await params;

  const task = await prisma.task.findFirst({
    where: { id: taskId, projectId: id, project: { organizationId: ctx.organizationId } },
  });
  if (!task) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await req.json().catch(() => null);
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const data = parsed.data;

  const updated = await prisma.task.update({
    where: { id: taskId },
    data: {
      ...data,
      startDate: data.startDate !== undefined ? (data.startDate ? new Date(data.startDate) : null) : undefined,
      dueDate: data.dueDate !== undefined ? (data.dueDate ? new Date(data.dueDate) : null) : undefined,
      completedAt: data.completedAt !== undefined ? (data.completedAt ? new Date(data.completedAt) : null) : undefined,
    },
    include: {
      ownerMember: { include: { user: { select: { id: true, name: true, avatarUrl: true } } } },
    },
  });

  await writeAudit({
    organizationId: ctx.organizationId,
    actorId: ctx.userId,
    action: "task.update",
    resourceType: "Task",
    resourceId: taskId,
    diff: { before: task, after: data },
    projectId: id,
  });

  // Recalculate project progress and health when a task completes or re-opens
  const completedChanged = (!!data.completedAt) !== (!!task.completedAt);
  if (completedChanged) {
    void syncProjectProgress(id).then(() => syncProjectHealth(id, ctx.userId));
  }

  // Fire task.completed event when completedAt is being set for the first time
  if (data.completedAt && !task.completedAt) {
    void fireEventTriggers("task.completed", {
      organizationId: ctx.organizationId,
      triggeredBy: ctx.userId,
      taskId,
      projectId: id,
    });
  }

  // Notify new owner when task is reassigned
  if (data.ownerMemberId && data.ownerMemberId !== task.ownerMemberId && updated.ownerMember?.user.id) {
    void sendNotification({
      organizationId: ctx.organizationId,
      recipientId: updated.ownerMember.user.id,
      senderId: ctx.userId,
      type: "task.assigned",
      title: "You were assigned a task",
      body: updated.title,
      link: `/projects/${id}/tasks/${taskId}`,
    });
  }

  return NextResponse.json(updated);
}

export async function DELETE(_req: NextRequest, { params }: { params: Params }) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;

  const { id, taskId } = await params;

  const task = await prisma.task.findFirst({
    where: { id: taskId, projectId: id, project: { organizationId: ctx.organizationId } },
  });
  if (!task) return NextResponse.json({ error: "Not found" }, { status: 404 });

  await prisma.task.delete({ where: { id: taskId } });

  await writeAudit({
    organizationId: ctx.organizationId,
    actorId: ctx.userId,
    action: "task.delete",
    resourceType: "Task",
    resourceId: taskId,
    diff: { title: task.title },
    projectId: id,
  });

  return NextResponse.json({ ok: true });
}

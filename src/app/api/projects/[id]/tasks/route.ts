import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/client";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";
import { writeAudit } from "@/lib/db/audit";
import { sendNotification } from "@/lib/db/notify";
import { fireEventTriggers } from "@/lib/workflows/event-trigger";

const createSchema = z.object({
  title: z.string().min(1).max(500),
  description: z.string().optional().nullable(),
  status: z.string().default("backlog"),
  priority: z.enum(["CRITICAL", "HIGH", "MEDIUM", "LOW"]).default("MEDIUM"),
  ownerMemberId: z.string().optional().nullable(),
  milestoneId: z.string().optional().nullable(),
  estimatedHours: z.number().optional().nullable(),
  startDate: z.string().datetime({ offset: true }).optional().nullable(),
  dueDate: z.string().datetime({ offset: true }).optional().nullable(),
  parentId: z.string().optional().nullable(),
});

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;

  const { id } = await params;

  const project = await prisma.project.findFirst({ where: { id, organizationId: ctx.organizationId } });
  if (!project) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const tasks = await prisma.task.findMany({
    where: { projectId: id, parentId: null },
    orderBy: [{ position: "asc" }, { createdAt: "asc" }],
    include: {
      ownerMember: { include: { user: { select: { id: true, name: true, avatarUrl: true } } } },
      milestone: { select: { id: true, title: true } },
      _count: { select: { subtasks: true, comments: true } },
    },
  });

  return NextResponse.json(tasks);
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;

  const { id } = await params;
  const project = await prisma.project.findFirst({ where: { id, organizationId: ctx.organizationId } });
  if (!project) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await req.json().catch(() => null);
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const { title, description, status, priority, ownerMemberId, milestoneId, estimatedHours, startDate, dueDate, parentId } = parsed.data;

  const task = await prisma.task.create({
    data: {
      projectId: id,
      title,
      description,
      status,
      priority,
      ownerMemberId: ownerMemberId ?? null,
      milestoneId: milestoneId ?? null,
      estimatedHours: estimatedHours ?? null,
      startDate: startDate ? new Date(startDate) : null,
      dueDate: dueDate ? new Date(dueDate) : null,
      parentId: parentId ?? null,
      createdById: ctx.userId,
    },
    include: {
      ownerMember: { include: { user: { select: { id: true, name: true, avatarUrl: true } } } },
    },
  });

  await writeAudit({
    organizationId: ctx.organizationId,
    actorId: ctx.userId,
    action: "task.create",
    resourceType: "Task",
    resourceId: task.id,
    diff: { title, status, priority },
    projectId: id,
  });

  // Notify assigned owner (if someone else created the task)
  if (task.ownerMember?.user.id) {
    void sendNotification({
      organizationId: ctx.organizationId,
      recipientId: task.ownerMember.user.id,
      senderId: ctx.userId,
      type: "task.assigned",
      title: "You were assigned a task",
      body: title,
      link: `/projects/${id}/tasks/${task.id}`,
    });
  }

  void fireEventTriggers("task.created", {
    organizationId: ctx.organizationId,
    triggeredBy: ctx.userId,
    taskId: task.id,
    title: task.title,
    status: task.status,
    priority: task.priority,
  });

  return NextResponse.json(task, { status: 201 });
}

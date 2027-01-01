import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/client";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";
import { writeAudit } from "@/lib/db/audit";
import { syncProjectProgress } from "@/lib/projects/progress";
import { syncProjectHealth } from "@/lib/projects/health";

const updateSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  description: z.string().optional().nullable(),
  dueDate: z.string().datetime({ offset: true }).optional().nullable(),
  status: z.enum(["PENDING", "IN_PROGRESS", "COMPLETED", "MISSED"]).optional(),
});

type Params = Promise<{ id: string; milestoneId: string }>;

export async function PATCH(req: NextRequest, { params }: { params: Params }) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;

  const { id, milestoneId } = await params;

  const milestone = await prisma.milestone.findFirst({
    where: { id: milestoneId, projectId: id, project: { organizationId: ctx.organizationId } },
  });
  if (!milestone) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await req.json().catch(() => null);
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const updated = await prisma.milestone.update({
    where: { id: milestoneId },
    data: {
      ...parsed.data,
      dueDate: parsed.data.dueDate !== undefined
        ? (parsed.data.dueDate ? new Date(parsed.data.dueDate) : null)
        : undefined,
      completedAt: parsed.data.status === "COMPLETED" && milestone.status !== "COMPLETED"
        ? new Date()
        : parsed.data.status && parsed.data.status !== "COMPLETED"
          ? null
          : undefined,
    },
  });

  await writeAudit({
    organizationId: ctx.organizationId,
    actorId: ctx.userId,
    action: "milestone.update",
    resourceType: "Milestone",
    resourceId: milestoneId,
    diff: parsed.data,
    projectId: id,
  });

  // Recalculate progress when milestone status changes
  const statusChanged = parsed.data.status && parsed.data.status !== milestone.status;
  if (statusChanged) {
    void syncProjectProgress(id).then(() => syncProjectHealth(id, ctx.userId));
  }

  return NextResponse.json(updated);
}

export async function DELETE(_req: NextRequest, { params }: { params: Params }) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;

  const { id, milestoneId } = await params;

  const milestone = await prisma.milestone.findFirst({
    where: { id: milestoneId, projectId: id, project: { organizationId: ctx.organizationId } },
  });
  if (!milestone) return NextResponse.json({ error: "Not found" }, { status: 404 });

  await prisma.milestone.delete({ where: { id: milestoneId } });

  await writeAudit({
    organizationId: ctx.organizationId,
    actorId: ctx.userId,
    action: "milestone.delete",
    resourceType: "Milestone",
    resourceId: milestoneId,
    projectId: id,
  });

  return NextResponse.json({ ok: true });
}

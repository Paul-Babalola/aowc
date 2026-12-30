import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/client";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";
import { writeAudit } from "@/lib/db/audit";

const createSchema = z.object({
  title: z.string().min(1).max(200),
  description: z.string().optional().nullable(),
  dueDate: z.string().datetime({ offset: true }).optional().nullable(),
  status: z.enum(["PENDING", "IN_PROGRESS", "COMPLETED", "MISSED"]).default("PENDING"),
});

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;

  const { id } = await params;
  const project = await prisma.project.findFirst({ where: { id, organizationId: ctx.organizationId } });
  if (!project) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const milestones = await prisma.milestone.findMany({
    where: { projectId: id },
    orderBy: { dueDate: "asc" },
    include: { _count: { select: { tasks: true } } },
  });

  return NextResponse.json(milestones);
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

  const { title, description, dueDate, status } = parsed.data;

  const milestone = await prisma.milestone.create({
    data: {
      projectId: id,
      title,
      description,
      dueDate: dueDate ? new Date(dueDate) : null,
      status,
    },
  });

  await writeAudit({
    organizationId: ctx.organizationId,
    actorId: ctx.userId,
    action: "milestone.create",
    resourceType: "Milestone",
    resourceId: milestone.id,
    diff: { title },
    projectId: id,
  });

  return NextResponse.json(milestone, { status: 201 });
}

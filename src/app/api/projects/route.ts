import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/client";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";
import { requirePermission, PERMISSIONS } from "@/lib/auth/permissions";

const PROJECT_STATUSES = ["PLANNING", "ACTIVE", "ON_HOLD", "COMPLETED", "CANCELLED"] as const;
type ProjectStatus = typeof PROJECT_STATUSES[number];
function isValidProjectStatus(s: string): s is ProjectStatus {
  return (PROJECT_STATUSES as readonly string[]).includes(s);
}
import { writeAudit } from "@/lib/db/audit";
import { fireEventTriggers } from "@/lib/workflows/event-trigger";

const createSchema = z.object({
  name: z.string().min(1).max(200),
  description: z.string().optional(),
  status: z.enum(["PLANNING", "ACTIVE", "ON_HOLD", "COMPLETED", "CANCELLED"]).default("PLANNING"),
  startDate: z.string().datetime({ offset: true }).optional().nullable(),
  targetDate: z.string().datetime({ offset: true }).optional().nullable(),
  estimatedBudget: z.number().optional().nullable(),
  currency: z.string().default("USD"),
  isTemplate: z.boolean().optional(),
  templateId: z.string().optional().nullable(),
});

export async function GET(req: NextRequest) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;

  const { searchParams } = new URL(req.url);
  const status = searchParams.get("status");
  const q = searchParams.get("q");
  const templatesOnly = searchParams.get("templates") === "true";

  const projects = await prisma.project.findMany({
    where: {
      organizationId: ctx.organizationId,
      ...(templatesOnly ? { isTemplate: true } : {}),
      ...(status && isValidProjectStatus(status) ? { status } : {}),
      ...(q ? { name: { contains: q, mode: "insensitive" } } : {}),
    },
    orderBy: { updatedAt: "desc" },
    include: {
      _count: { select: { tasks: true, members: true } },
      members: {
        take: 5,
        include: { member: { include: { user: { select: { name: true, avatarUrl: true } } } } },
      },
    },
  });

  return NextResponse.json(projects);
}

export async function POST(req: NextRequest) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;
  const denied = requirePermission(ctx, PERMISSIONS.PROJECTS_CREATE);
  if (denied) return denied;

  const body = await req.json().catch(() => null);
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const { name, description, status, startDate, targetDate, estimatedBudget, currency, isTemplate, templateId } = parsed.data;

  const project = await prisma.project.create({
    data: {
      organizationId: ctx.organizationId,
      name,
      description,
      status,
      startDate: startDate ? new Date(startDate) : null,
      targetDate: targetDate ? new Date(targetDate) : null,
      estimatedBudget: estimatedBudget ?? null,
      currency,
      createdById: ctx.userId,
      isTemplate: isTemplate ?? false,
      templateId: templateId ?? null,
      members: {
        create: { memberId: ctx.memberId, role: "MANAGER" },
      },
    },
  });

  // Copy tasks from template if one was specified
  if (templateId) {
    const templateTasks = await prisma.task.findMany({
      where: { projectId: templateId, parentId: null },
      select: { title: true, description: true, priority: true, estimatedHours: true, position: true },
    });
    if (templateTasks.length > 0) {
      await prisma.task.createMany({
        data: templateTasks.map((t) => ({
          projectId: project.id,
          title: t.title,
          description: t.description,
          priority: t.priority,
          estimatedHours: t.estimatedHours,
          position: t.position,
          createdById: ctx.userId,
        })),
      });
    }
  }

  await writeAudit({
    organizationId: ctx.organizationId,
    actorId: ctx.userId,
    action: "project.create",
    resourceType: "Project",
    resourceId: project.id,
    diff: { name, fromTemplate: templateId ?? undefined },
    projectId: project.id,
  });

  void fireEventTriggers("project.created", {
    organizationId: ctx.organizationId,
    triggeredBy: ctx.userId,
    projectId: project.id,
  });

  return NextResponse.json(project, { status: 201 });
}

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/client";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";
import { writeAudit } from "@/lib/db/audit";

const createSchema = z.object({
  name: z.string().min(1).max(200),
  description: z.string().optional(),
  status: z.enum(["PLANNING", "ACTIVE", "ON_HOLD", "COMPLETED", "CANCELLED"]).default("PLANNING"),
  startDate: z.string().datetime({ offset: true }).optional().nullable(),
  targetDate: z.string().datetime({ offset: true }).optional().nullable(),
  estimatedBudget: z.number().optional().nullable(),
  currency: z.string().default("USD"),
});

export async function GET(req: NextRequest) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;

  const { searchParams } = new URL(req.url);
  const status = searchParams.get("status");
  const q = searchParams.get("q");

  const projects = await prisma.project.findMany({
    where: {
      organizationId: ctx.organizationId,
      ...(status ? { status: status as never } : {}),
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

  const body = await req.json().catch(() => null);
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const { name, description, status, startDate, targetDate, estimatedBudget, currency } = parsed.data;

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
      members: {
        create: { memberId: ctx.memberId, role: "MANAGER" },
      },
    },
  });

  await writeAudit({
    organizationId: ctx.organizationId,
    actorId: ctx.userId,
    action: "project.create",
    resourceType: "Project",
    resourceId: project.id,
    diff: { name },
    projectId: project.id,
  });

  return NextResponse.json(project, { status: 201 });
}

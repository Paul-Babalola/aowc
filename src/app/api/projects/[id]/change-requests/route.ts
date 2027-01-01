import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/client";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";
import { writeAudit } from "@/lib/db/audit";

const createSchema = z.object({
  title: z.string().min(1).max(300),
  type: z.enum(["SCOPE", "TIMELINE", "RESOURCE", "BUDGET", "DELIVERABLE", "DEPENDENCY"]),
  description: z.string().min(1),
  justification: z.string().optional(),
  impactAssessment: z.string().optional(),
});

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;

  const { id } = await params;
  const project = await prisma.project.findFirst({ where: { id, organizationId: ctx.organizationId } });
  if (!project) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const requests = await prisma.projectChangeRequest.findMany({
    where: { projectId: id },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json(requests);
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;

  const { id } = await params;
  const project = await prisma.project.findFirst({
    where: { id, organizationId: ctx.organizationId },
    select: {
      id: true,
      status: true,
      targetDate: true,
      estimatedBudget: true,
      approvedBudget: true,
    },
  });
  if (!project) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await req.json().catch(() => null);
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const member = await prisma.organizationMember.findFirst({
    where: { userId: ctx.userId, organizationId: ctx.organizationId },
    select: { id: true },
  });

  const request = await prisma.projectChangeRequest.create({
    data: {
      projectId: id,
      title: parsed.data.title,
      type: parsed.data.type,
      description: parsed.data.description,
      justification: parsed.data.justification,
      impactAssessment: parsed.data.impactAssessment,
      submittedById: member?.id ?? ctx.userId,
      status: "PENDING",
      baselineSnapshot: {
        targetDate: project.targetDate,
        estimatedBudget: project.estimatedBudget?.toString() ?? null,
        approvedBudget: project.approvedBudget?.toString() ?? null,
      },
    },
  });

  await writeAudit({
    organizationId: ctx.organizationId,
    actorId: ctx.userId,
    action: "change_request.create",
    resourceType: "ProjectChangeRequest",
    resourceId: request.id,
    diff: parsed.data,
    projectId: id,
  });

  return NextResponse.json(request, { status: 201 });
}

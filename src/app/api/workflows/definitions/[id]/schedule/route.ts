import { NextResponse } from "next/server";
import { getSessionWithMember } from "@/lib/auth/session";
import { prisma } from "@/lib/db/client";
import { getNextRunDate, isValidCron } from "@/lib/scheduler/workflow-scheduler";

type Params = { params: Promise<{ id: string }> };

async function getDefinitionForOrg(id: string, organizationId: string) {
  return prisma.workflowDefinition.findFirst({
    where: { id, organizationId },
    select: { id: true },
  });
}

export async function GET(_req: Request, { params }: Params) {
  const { id } = await params;
  const session = await getSessionWithMember();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const def = await getDefinitionForOrg(id, session.member.organizationId);
  if (!def) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const schedule = await prisma.workflowSchedule.findFirst({
    where: { definitionId: id },
  });

  return NextResponse.json({ schedule });
}

export async function PUT(req: Request, { params }: Params) {
  const { id } = await params;
  const session = await getSessionWithMember();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const def = await getDefinitionForOrg(id, session.member.organizationId);
  if (!def) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await req.json();
  const { cronExpr, timezone = "UTC", isActive = true } = body as {
    cronExpr: string;
    timezone?: string;
    isActive?: boolean;
  };

  if (!isValidCron(cronExpr)) {
    return NextResponse.json({ error: "Invalid cron expression" }, { status: 400 });
  }

  const nextRunAt = getNextRunDate(cronExpr, timezone);

  const existing = await prisma.workflowSchedule.findFirst({
    where: { definitionId: id },
  });

  let schedule;
  if (existing) {
    schedule = await prisma.workflowSchedule.update({
      where: { id: existing.id },
      data: { cronExpr, timezone, isActive, nextRunAt },
    });
  } else {
    schedule = await prisma.workflowSchedule.create({
      data: {
        definitionId: id,
        createdById: session.user.id,
        cronExpr,
        timezone,
        isActive,
        nextRunAt,
      },
    });
  }

  return NextResponse.json({ schedule });
}

export async function DELETE(_req: Request, { params }: Params) {
  const { id } = await params;
  const session = await getSessionWithMember();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const def = await getDefinitionForOrg(id, session.member.organizationId);
  if (!def) return NextResponse.json({ error: "Not found" }, { status: 404 });

  await prisma.workflowSchedule.deleteMany({ where: { definitionId: id } });

  return NextResponse.json({ ok: true });
}

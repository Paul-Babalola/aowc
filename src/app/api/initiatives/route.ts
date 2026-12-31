import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";
import { getSession } from "@/lib/auth/session";

export async function GET() {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const member = await prisma.organizationMember.findFirst({
    where: { userId: user.id, status: "ACTIVE" },
    select: { organizationId: true },
  });
  if (!member) return NextResponse.json({ error: "No org" }, { status: 403 });

  const initiatives = await prisma.initiative.findMany({
    where: { organizationId: member.organizationId },
    include: {
      objective: { select: { id: true, title: true } },
      projects: { include: { project: { select: { id: true, name: true, status: true, health: true, progress: true } } } },
    },
    orderBy: { createdAt: "desc" },
    take: 200,
  });
  return NextResponse.json(initiatives);
}

export async function POST(req: NextRequest) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const member = await prisma.organizationMember.findFirst({
    where: { userId: user.id, status: "ACTIVE" },
    select: { organizationId: true, id: true },
  });
  if (!member) return NextResponse.json({ error: "No org" }, { status: 403 });
  const body = await req.json();

  const initiative = await prisma.initiative.create({
    data: {
      organizationId: member.organizationId,
      title: body.title,
      description: body.description || null,
      objectiveId: body.objectiveId || null,
      ownerId: member.id,
      status: body.status || "ACTIVE",
      startDate: body.startDate ? new Date(body.startDate) : null,
      targetDate: body.targetDate ? new Date(body.targetDate) : null,
    },
    include: {
      objective: { select: { id: true, title: true } },
      projects: { include: { project: { select: { id: true, name: true, status: true } } } },
    },
  });
  return NextResponse.json(initiative, { status: 201 });
}

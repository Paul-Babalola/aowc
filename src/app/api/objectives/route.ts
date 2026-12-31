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
  const objectives = await prisma.objective.findMany({
    where: { organizationId: member.organizationId },
    include: {
      initiatives: { select: { id: true, title: true } },
      projects: { select: { projectId: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 200,
  });
  return NextResponse.json(objectives);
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
  if (!body.title?.trim()) return NextResponse.json({ error: "Title required" }, { status: 400 });
  const objective = await prisma.objective.create({
    data: {
      organizationId: member.organizationId,
      title: body.title.trim(),
      description: body.description || null,
      ownerId: member.id,
      targetDate: body.targetDate ? new Date(body.targetDate) : null,
      status: body.status || "ACTIVE",
    },
  });
  return NextResponse.json(objective, { status: 201 });
}

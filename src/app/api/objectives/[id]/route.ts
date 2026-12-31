import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";
import { getSession } from "@/lib/auth/session";

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const member = await prisma.organizationMember.findFirst({
    where: { userId: user.id, status: "ACTIVE" },
    select: { organizationId: true },
  });
  if (!member) return NextResponse.json({ error: "No org" }, { status: 403 });
  const obj = await prisma.objective.findFirst({
    where: { id, organizationId: member.organizationId },
    include: {
      initiatives: {
        include: {
          projects: {
            include: { project: { select: { id: true, name: true, status: true, health: true, progress: true } } },
          },
        },
      },
      projects: {
        include: { project: { select: { id: true, name: true, status: true, health: true, progress: true } } },
      },
    },
  });
  if (!obj) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(obj);
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const member = await prisma.organizationMember.findFirst({
    where: { userId: user.id, status: "ACTIVE" },
    select: { organizationId: true },
  });
  if (!member) return NextResponse.json({ error: "No org" }, { status: 403 });
  const body = await req.json();
  const obj = await prisma.objective.update({
    where: { id },
    data: {
      title: body.title,
      description: body.description,
      status: body.status,
      targetDate: body.targetDate ? new Date(body.targetDate) : null,
    },
  });
  return NextResponse.json(obj);
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const member = await prisma.organizationMember.findFirst({
    where: { userId: user.id, status: "ACTIVE" },
    select: { organizationId: true },
  });
  if (!member) return NextResponse.json({ error: "No org" }, { status: 403 });
  await prisma.objective.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}

import { NextResponse } from "next/server";
import { getSessionWithMember } from "@/lib/auth/session";
import { prisma } from "@/lib/db/client";

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Params) {
  const { id } = await params;
  const session = await getSessionWithMember();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const timer = await prisma.timer.findFirst({
    where: { taskId: id, userId: session.user.id, stoppedAt: null },
  });

  return NextResponse.json({ timer });
}

export async function POST(_req: Request, { params }: Params) {
  const { id } = await params;
  const session = await getSessionWithMember();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const existing = await prisma.timer.findFirst({
    where: { taskId: id, userId: session.user.id, stoppedAt: null },
  });
  if (existing) return NextResponse.json({ timer: existing });

  const timer = await prisma.timer.create({
    data: { taskId: id, userId: session.user.id },
  });

  return NextResponse.json({ timer }, { status: 201 });
}

export async function DELETE(_req: Request, { params }: Params) {
  const { id } = await params;
  const session = await getSessionWithMember();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const active = await prisma.timer.findFirst({
    where: { taskId: id, userId: session.user.id, stoppedAt: null },
  });
  if (!active) return NextResponse.json({ error: "No active timer" }, { status: 404 });

  const stoppedAt = new Date();
  const hours = (stoppedAt.getTime() - active.startedAt.getTime()) / 3_600_000;

  const timer = await prisma.timer.update({
    where: { id: active.id },
    data: { stoppedAt, hours },
  });

  return NextResponse.json({ timer });
}

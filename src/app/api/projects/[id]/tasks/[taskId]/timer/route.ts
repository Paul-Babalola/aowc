import { NextRequest, NextResponse } from "next/server";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";
import { prisma } from "@/lib/db/client";

type Params = { params: Promise<{ id: string; taskId: string }> };

export async function GET(_req: NextRequest, { params }: Params) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;
  const { taskId } = await params;
  const timer = await prisma.timer.findFirst({
    where: { taskId, userId: ctx.userId, stoppedAt: null },
  });
  return NextResponse.json(timer ?? null);
}

export async function POST(_req: NextRequest, { params }: Params) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;
  const { taskId } = await params;

  const existingTimers = await prisma.timer.findMany({
    where: { userId: ctx.userId, stoppedAt: null },
  });
  for (const t of existingTimers) {
    const hours = (Date.now() - t.startedAt.getTime()) / 3_600_000;
    await prisma.timer.update({
      where: { id: t.id },
      data: { stoppedAt: new Date(), hours },
    });
  }

  const timer = await prisma.timer.create({
    data: { taskId, userId: ctx.userId },
  });
  return NextResponse.json(timer, { status: 201 });
}

export async function PATCH(req: NextRequest, { params }: Params) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;
  const { taskId } = await params;
  const body = await req.json().catch(() => ({}));

  const timer = await prisma.timer.findFirst({
    where: { taskId, userId: ctx.userId, stoppedAt: null },
  });
  if (!timer) return NextResponse.json({ error: "No active timer" }, { status: 404 });

  const stoppedAt = new Date();
  const hours = (stoppedAt.getTime() - timer.startedAt.getTime()) / 3_600_000;

  const updated = await prisma.timer.update({
    where: { id: timer.id },
    data: { stoppedAt, hours, note: (body as { note?: string }).note ?? null },
  });

  await prisma.timeEntry.create({
    data: {
      taskId,
      userId: ctx.userId,
      date: stoppedAt,
      hours,
      note: (body as { note?: string }).note ? `Timer: ${(body as { note?: string }).note}` : "Timer",
    },
  });

  return NextResponse.json(updated);
}

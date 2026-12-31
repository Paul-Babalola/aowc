import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";

type Params = Promise<{ id: string; taskId: string }>;

export async function GET(_req: NextRequest, { params }: { params: Params }) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;

  const { taskId } = await params;

  const entries = await prisma.timeEntry.findMany({
    where: { taskId },
    orderBy: { date: "desc" },
  });

  const userIds = [...new Set(entries.map((e) => e.userId))];
  const users = await prisma.user.findMany({
    where: { id: { in: userIds } },
    select: { id: true, name: true, email: true },
  });
  const userMap = Object.fromEntries(users.map((u) => [u.id, u]));

  return NextResponse.json(
    entries.map((e) => ({
      ...e,
      hours: Number(e.hours),
      loggedByName: userMap[e.userId]?.name ?? userMap[e.userId]?.email ?? "Unknown",
    }))
  );
}

export async function POST(req: NextRequest, { params }: { params: Params }) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;

  const { taskId } = await params;
  const { hours, date, note } = await req.json();

  if (!hours || hours <= 0) {
    return NextResponse.json({ error: "Hours must be positive" }, { status: 400 });
  }

  const entry = await prisma.timeEntry.create({
    data: {
      taskId,
      userId: ctx.userId,
      hours,
      date: date ? new Date(date) : new Date(),
      note: note?.trim() || null,
    },
  });

  return NextResponse.json({ ...entry, hours: Number(entry.hours) }, { status: 201 });
}

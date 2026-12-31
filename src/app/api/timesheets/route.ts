import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { prisma } from "@/lib/db/client";

function getMondayOfWeek(date: Date): Date {
  const d = new Date(date);
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  d.setDate(diff);
  d.setHours(0, 0, 0, 0);
  return d;
}

export async function GET() {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const timesheets = await prisma.timesheet.findMany({
    where: { userId: user.id },
    include: { _count: { select: { entries: true } } },
    orderBy: { weekStart: "desc" },
    take: 24,
  });

  return NextResponse.json({ timesheets });
}

export async function POST() {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const weekStart = getMondayOfWeek(new Date());

  const timesheet = await prisma.timesheet.upsert({
    where: { userId_weekStart: { userId: user.id, weekStart } },
    create: { userId: user.id, weekStart },
    update: {},
    include: { entries: true },
  });

  return NextResponse.json({ timesheet }, { status: 201 });
}

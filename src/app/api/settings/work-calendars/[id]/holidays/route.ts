import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";
import { prisma } from "@/lib/db/client";

const createSchema = z.object({
  name: z.string().min(1),
  date: z.string().datetime({ offset: true }),
});

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;
  const { id } = await params;

  const cal = await prisma.workCalendar.findFirst({ where: { id, organizationId: ctx.organizationId } });
  if (!cal) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const holidays = await prisma.publicHoliday.findMany({
    where: { calendarId: id },
    orderBy: { date: "asc" },
  });
  return NextResponse.json(holidays);
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;
  if (!ctx.permissions.includes("*") && !ctx.permissions.includes("MANAGE_MEMBERS")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const { id } = await params;
  const cal = await prisma.workCalendar.findFirst({ where: { id, organizationId: ctx.organizationId } });
  if (!cal) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await req.json().catch(() => ({}));
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const holiday = await prisma.publicHoliday.create({
    data: { calendarId: id, name: parsed.data.name, date: new Date(parsed.data.date) },
  });
  return NextResponse.json(holiday, { status: 201 });
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;
  if (!ctx.permissions.includes("*") && !ctx.permissions.includes("MANAGE_MEMBERS")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const { id } = await params;
  const cal = await prisma.workCalendar.findFirst({ where: { id, organizationId: ctx.organizationId } });
  if (!cal) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await req.json().catch(() => ({}));
  const holidayId = body.holidayId as string | undefined;
  if (!holidayId) return NextResponse.json({ error: "holidayId required" }, { status: 400 });

  await prisma.publicHoliday.deleteMany({ where: { id: holidayId, calendarId: id } });
  return new NextResponse(null, { status: 204 });
}

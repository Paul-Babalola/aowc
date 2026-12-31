import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";
import { prisma } from "@/lib/db/client";

const schema = z.object({
  name: z.string().min(1),
  timezone: z.string().default("UTC"),
  workdayStart: z.string().regex(/^\d{2}:\d{2}$/).default("09:00"),
  workdayEnd: z.string().regex(/^\d{2}:\d{2}$/).default("17:00"),
  workDays: z.array(z.number().int().min(0).max(6)).default([1, 2, 3, 4, 5]),
  isDefault: z.boolean().default(false),
});

export async function GET() {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;

  const calendars = await prisma.workCalendar.findMany({
    where: { organizationId: ctx.organizationId },
    orderBy: [{ isDefault: "desc" }, { name: "asc" }],
    include: { _count: { select: { holidays: true } } },
    take: 100,
  });
  return NextResponse.json(calendars);
}

export async function POST(req: NextRequest) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;
  if (!ctx.permissions.includes("*") && !ctx.permissions.includes("MANAGE_MEMBERS")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json().catch(() => ({}));
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  if (parsed.data.isDefault) {
    await prisma.workCalendar.updateMany({
      where: { organizationId: ctx.organizationId, isDefault: true },
      data: { isDefault: false },
    });
  }

  const calendar = await prisma.workCalendar.create({
    data: { organizationId: ctx.organizationId, ...parsed.data },
  });
  return NextResponse.json(calendar, { status: 201 });
}

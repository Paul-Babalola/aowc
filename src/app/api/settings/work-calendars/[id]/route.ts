import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";
import { prisma } from "@/lib/db/client";

const patchSchema = z.object({
  name: z.string().min(1).optional(),
  timezone: z.string().optional(),
  workdayStart: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  workdayEnd: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  workDays: z.array(z.number().int().min(0).max(6)).optional(),
  isDefault: z.boolean().optional(),
});

async function getCalendar(id: string, orgId: string) {
  return prisma.workCalendar.findFirst({ where: { id, organizationId: orgId } });
}

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;
  const { id } = await params;

  const cal = await prisma.workCalendar.findFirst({
    where: { id, organizationId: ctx.organizationId },
    include: { holidays: { orderBy: { date: "asc" } } },
  });
  if (!cal) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(cal);
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;
  if (!ctx.permissions.includes("*") && !ctx.permissions.includes("MANAGE_MEMBERS")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const { id } = await params;
  const cal = await getCalendar(id, ctx.organizationId);
  if (!cal) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await req.json().catch(() => ({}));
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  if (parsed.data.isDefault) {
    await prisma.workCalendar.updateMany({
      where: { organizationId: ctx.organizationId, isDefault: true },
      data: { isDefault: false },
    });
  }

  const updated = await prisma.workCalendar.update({ where: { id }, data: parsed.data });
  return NextResponse.json(updated);
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;
  if (!ctx.permissions.includes("*") && !ctx.permissions.includes("MANAGE_MEMBERS")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const { id } = await params;
  const cal = await getCalendar(id, ctx.organizationId);
  if (!cal) return NextResponse.json({ error: "Not found" }, { status: 404 });

  await prisma.workCalendar.delete({ where: { id } });
  return new NextResponse(null, { status: 204 });
}

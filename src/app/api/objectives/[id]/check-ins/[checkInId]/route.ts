import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";
import { prisma } from "@/lib/db/client";

const patchSchema = z.object({
  summary: z.string().optional().nullable(),
  confidence: z.number().int().min(1).max(10).optional().nullable(),
});

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; checkInId: string }> }
) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;
  const { id, checkInId } = await params;

  const obj = await prisma.objective.findFirst({
    where: { id, organizationId: ctx.organizationId },
    select: { id: true },
  });
  if (!obj) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const checkIn = await prisma.oKRCheckIn.findFirst({ where: { id: checkInId, objectiveId: id } });
  if (!checkIn) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const perms: string[] = ctx.permissions ?? [];
  const isAdmin = perms.includes("*") || perms.includes("MANAGE_MEMBERS");
  if (checkIn.createdById !== ctx.userId && !isAdmin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json().catch(() => ({}));
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const updated = await prisma.oKRCheckIn.update({
    where: { id: checkInId },
    data: parsed.data,
  });
  return NextResponse.json(updated);
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string; checkInId: string }> }
) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;
  const { id, checkInId } = await params;

  const obj = await prisma.objective.findFirst({
    where: { id, organizationId: ctx.organizationId },
    select: { id: true },
  });
  if (!obj) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const checkIn = await prisma.oKRCheckIn.findFirst({ where: { id: checkInId, objectiveId: id } });
  if (!checkIn) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const perms: string[] = ctx.permissions ?? [];
  const isAdmin = perms.includes("*") || perms.includes("MANAGE_MEMBERS");
  if (checkIn.createdById !== ctx.userId && !isAdmin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  await prisma.oKRCheckIn.delete({ where: { id: checkInId } });
  return NextResponse.json({ ok: true });
}

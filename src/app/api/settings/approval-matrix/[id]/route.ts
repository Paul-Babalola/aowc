import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/client";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";
import { requirePermission, PERMISSIONS } from "@/lib/auth/permissions";

const updateSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  proposalType: z.enum(["BOTTOM_UP", "TOP_DOWN"]).optional().nullable(),
  category: z.string().optional().nullable(),
  impactLevel: z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"]).optional().nullable(),
  levelsJson: z.array(z.object({
    level: z.number().int().min(0),
    role: z.string().optional(),
    memberId: z.string().optional(),
    type: z.enum(["APPROVE", "ACKNOWLEDGE", "REVIEW"]),
    required: z.boolean(),
  })).optional(),
  isActive: z.boolean().optional(),
});

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;
  const denied = requirePermission(ctx, PERMISSIONS.SETTINGS_ORG);
  if (denied) return denied;

  const { id } = await params;
  const existing = await prisma.approvalMatrix.findFirst({
    where: { id, organizationId: ctx.organizationId },
  });
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await req.json().catch(() => null);
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const updated = await prisma.approvalMatrix.update({
    where: { id },
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    data: parsed.data as any,
  });

  return NextResponse.json(updated);
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;
  const denied = requirePermission(ctx, PERMISSIONS.SETTINGS_ORG);
  if (denied) return denied;

  const { id } = await params;
  const existing = await prisma.approvalMatrix.findFirst({
    where: { id, organizationId: ctx.organizationId },
  });
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

  await prisma.approvalMatrix.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}

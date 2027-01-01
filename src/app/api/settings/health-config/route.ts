import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/client";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";
import { requirePermission, PERMISSIONS } from "@/lib/auth/permissions";

const updateSchema = z.object({
  atRiskOverduePct: z.number().int().min(1).max(100).optional(),
  offTrackOverduePct: z.number().int().min(1).max(100).optional(),
  atRiskBlockers: z.number().int().min(1).optional(),
  offTrackBlockers: z.number().int().min(1).optional(),
  progressBehindDays: z.number().int().min(1).optional(),
  formalChangeTimelineDays: z.number().int().min(1).optional(),
  formalChangeBudgetPct: z.number().int().min(1).max(100).optional(),
});

export async function GET() {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;

  const config = await prisma.orgHealthConfig.findUnique({
    where: { organizationId: ctx.organizationId },
  });

  // Return defaults if not configured yet
  return NextResponse.json(config ?? {
    atRiskOverduePct: 20,
    offTrackOverduePct: 40,
    atRiskBlockers: 2,
    offTrackBlockers: 5,
    progressBehindDays: 7,
    formalChangeTimelineDays: 14,
    formalChangeBudgetPct: 10,
  });
}

export async function PUT(req: NextRequest) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;
  const denied = requirePermission(ctx, PERMISSIONS.SETTINGS_ORG);
  if (denied) return denied;

  const body = await req.json().catch(() => null);
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const config = await prisma.orgHealthConfig.upsert({
    where: { organizationId: ctx.organizationId },
    create: { organizationId: ctx.organizationId, ...parsed.data },
    update: parsed.data,
  });

  return NextResponse.json(config);
}

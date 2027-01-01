import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/client";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";
import { requirePermission, PERMISSIONS } from "@/lib/auth/permissions";

const levelSchema = z.object({
  level: z.number().int().min(0),
  role: z.string().optional(),
  memberId: z.string().optional(),
  type: z.enum(["APPROVE", "ACKNOWLEDGE", "REVIEW"]),
  required: z.boolean(),
});

const createSchema = z.object({
  name: z.string().min(1).max(200),
  proposalType: z.enum(["BOTTOM_UP", "TOP_DOWN"]).optional().nullable(),
  category: z.string().optional().nullable(),
  impactLevel: z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"]).optional().nullable(),
  levelsJson: z.array(levelSchema),
  isActive: z.boolean().optional(),
});

export async function GET(_req: NextRequest) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;

  const matrices = await prisma.approvalMatrix.findMany({
    where: { organizationId: ctx.organizationId },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json(matrices);
}

export async function POST(req: NextRequest) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;
  const denied = requirePermission(ctx, PERMISSIONS.SETTINGS_ORG);
  if (denied) return denied;

  const body = await req.json().catch(() => null);
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const matrix = await prisma.approvalMatrix.create({
    data: {
      organizationId: ctx.organizationId,
      createdById: ctx.userId,
      ...parsed.data,
      levelsJson: parsed.data.levelsJson,
    },
  });

  return NextResponse.json(matrix, { status: 201 });
}

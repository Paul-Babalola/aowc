import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";
import { requirePermission, PERMISSIONS } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db/client";
import { writeAudit } from "@/lib/db/audit";

const createSchema = z.object({
  dataCategory: z.string().min(1),
  retentionDays: z.number().int().positive(),
  legalHold: z.boolean().optional(),
});

export async function GET(req: NextRequest) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;

  const policies = await prisma.retentionPolicy.findMany({
    where: { organizationId: ctx.organizationId },
    orderBy: { dataCategory: "asc" },
    take: 500,
  });

  return NextResponse.json({ policies });
}

export async function POST(req: NextRequest) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;
  const denied = requirePermission(ctx, PERMISSIONS.SETTINGS_RETENTION);
  if (denied) return denied;

  const body = await req.json().catch(() => null);
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid input" }, { status: 400 });

  const policy = await prisma.retentionPolicy.upsert({
    where: {
      organizationId_dataCategory: {
        organizationId: ctx.organizationId,
        dataCategory: parsed.data.dataCategory,
      },
    },
    create: {
      organizationId: ctx.organizationId,
      dataCategory: parsed.data.dataCategory,
      retentionDays: parsed.data.retentionDays,
      legalHold: parsed.data.legalHold ?? false,
      updatedById: ctx.userId,
    },
    update: {
      retentionDays: parsed.data.retentionDays,
      legalHold: parsed.data.legalHold ?? false,
      updatedById: ctx.userId,
    },
  });

  await writeAudit({ organizationId: ctx.organizationId, actorId: ctx.userId, action: "retention.policy.upserted", resourceType: "RetentionPolicy", resourceId: policy.id, diff: { dataCategory: policy.dataCategory, retentionDays: policy.retentionDays } });

  return NextResponse.json({ policy }, { status: 201 });
}

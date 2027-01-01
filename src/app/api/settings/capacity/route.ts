import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/client";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";
import { requirePermission, PERMISSIONS } from "@/lib/auth/permissions";
import { writeAudit } from "@/lib/db/audit";

const createSchema = z.object({
  memberId: z.string().min(1),
  weeklyHours: z.number().int().min(1).max(168),
  effectiveFrom: z.string().datetime({ offset: true }),
  effectiveTo: z.string().datetime({ offset: true }).optional().nullable(),
  nonProjectPct: z.number().int().min(0).max(100).optional(),
  notes: z.string().optional().nullable(),
});

export async function GET(_req: NextRequest) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;

  const configs = await prisma.capacityConfig.findMany({
    where: { organizationId: ctx.organizationId },
    orderBy: { effectiveFrom: "desc" },
    include: {
      member: {
        include: { user: { select: { id: true, name: true, email: true } } },
      },
    },
    take: 500,
  });

  return NextResponse.json(configs);
}

export async function POST(req: NextRequest) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;
  const denied = requirePermission(ctx, PERMISSIONS.MEMBERS_INVITE);
  if (denied) return denied;

  const body = await req.json().catch(() => null);
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const member = await prisma.organizationMember.findFirst({
    where: { id: parsed.data.memberId, organizationId: ctx.organizationId },
  });
  if (!member) return NextResponse.json({ error: "Member not found" }, { status: 404 });

  const config = await prisma.capacityConfig.create({
    data: {
      organizationId: ctx.organizationId,
      createdById: ctx.userId,
      ...parsed.data,
      effectiveFrom: new Date(parsed.data.effectiveFrom),
      effectiveTo: parsed.data.effectiveTo ? new Date(parsed.data.effectiveTo) : null,
    },
  });

  await writeAudit({
    organizationId: ctx.organizationId,
    actorId: ctx.userId,
    action: "capacity_config.create",
    resourceType: "CapacityConfig",
    resourceId: config.id,
    diff: parsed.data,
  });

  return NextResponse.json(config, { status: 201 });
}

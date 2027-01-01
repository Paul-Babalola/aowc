import { NextResponse } from "next/server";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";
import { prisma } from "@/lib/db/client";

const DEFAULT_WEEKLY_CAPACITY = 40;

async function getEffectiveCapacity(
  memberId: string,
  organizationId: string,
): Promise<{ weeklyHours: number; nonProjectPct: number }> {
  const now = new Date();
  const config = await prisma.capacityConfig.findFirst({
    where: {
      memberId,
      organizationId,
      effectiveFrom: { lte: now },
      OR: [{ effectiveTo: null }, { effectiveTo: { gt: now } }],
    },
    orderBy: { effectiveFrom: "desc" },
    select: { weeklyHours: true, nonProjectPct: true },
  });
  return config ?? { weeklyHours: DEFAULT_WEEKLY_CAPACITY, nonProjectPct: 0 };
}

export async function GET() {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;

  const [members, org] = await Promise.all([
    prisma.organizationMember.findMany({
      where: { organizationId: ctx.organizationId, status: "ACTIVE" },
      select: {
        id: true,
        positionTitle: true,
        weeklyCapacityHours: true,
        user: { select: { id: true, name: true, email: true, avatarUrl: true } },
      },
      take: 500,
    }),
    prisma.organization.findUnique({
      where: { id: ctx.organizationId },
      select: { overloadThresholdPct: true },
    }),
  ]);

  const overloadThreshold = org?.overloadThresholdPct ?? 100;
  const memberIds = members.map((m) => m.id);

  const tasks = await prisma.task.findMany({
    where: {
      ownerMemberId: { in: memberIds },
      project: { organizationId: ctx.organizationId },
      statusCategory: { notIn: ["COMPLETED", "CANCELLED"] },
    },
    select: {
      ownerMemberId: true,
      estimatedHours: true,
      dueDate: true,
    },
  });

  const workloadMap = new Map<string, { taskCount: number; estimatedHours: number; overdueCount: number }>();
  for (const t of tasks) {
    if (!t.ownerMemberId) continue;
    const existing = workloadMap.get(t.ownerMemberId) ?? { taskCount: 0, estimatedHours: 0, overdueCount: 0 };
    existing.taskCount += 1;
    existing.estimatedHours += Number(t.estimatedHours ?? 0);
    if (t.dueDate && new Date(t.dueDate) < new Date()) existing.overdueCount += 1;
    workloadMap.set(t.ownerMemberId, existing);
  }

  const result = await Promise.all(
    members.map(async (m) => {
      const cap = await getEffectiveCapacity(m.id, ctx.organizationId);
      const effectiveHours = cap.weeklyHours * (1 - cap.nonProjectPct / 100);
      const stats = workloadMap.get(m.id) ?? { taskCount: 0, estimatedHours: 0, overdueCount: 0 };
      const utilizationPct = effectiveHours > 0
        ? Math.round((stats.estimatedHours / effectiveHours) * 100)
        : 0;
      const isOverloaded = utilizationPct > overloadThreshold || stats.overdueCount > 2;
      return {
        memberId: m.id,
        name: m.user.name ?? m.user.email,
        email: m.user.email,
        avatarUrl: m.user.avatarUrl,
        positionTitle: m.positionTitle,
        activeTaskCount: stats.taskCount,
        estimatedHours: stats.estimatedHours,
        weeklyCapacity: effectiveHours,
        utilizationPct,
        overdueCount: stats.overdueCount,
        isOverloaded,
      };
    }),
  );

  return NextResponse.json(result);
}

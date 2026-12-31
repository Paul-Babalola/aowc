import { NextResponse } from "next/server";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";
import { prisma } from "@/lib/db/client";

const DEFAULT_WEEKLY_CAPACITY = 40;

export async function GET() {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;

  const members = await prisma.organizationMember.findMany({
    where: { organizationId: ctx.organizationId, status: "ACTIVE" },
    select: {
      id: true,
      positionTitle: true,
      weeklyCapacityHours: true,
      user: { select: { id: true, name: true, email: true, avatarUrl: true } },
    },
    take: 500,
  });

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
      priority: true,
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

  const result = members.map((m) => {
    const capacity = m.weeklyCapacityHours ?? DEFAULT_WEEKLY_CAPACITY;
    const stats = workloadMap.get(m.id) ?? { taskCount: 0, estimatedHours: 0, overdueCount: 0 };
    const utilizationPct = capacity > 0 ? Math.round((stats.estimatedHours / capacity) * 100) : 0;
    const isOverloaded = utilizationPct > 100 || stats.overdueCount > 2;
    return {
      memberId: m.id,
      name: m.user.name ?? m.user.email,
      email: m.user.email,
      avatarUrl: m.user.avatarUrl,
      positionTitle: m.positionTitle,
      activeTaskCount: stats.taskCount,
      estimatedHours: stats.estimatedHours,
      weeklyCapacity: capacity,
      utilizationPct,
      overdueCount: stats.overdueCount,
      isOverloaded,
    };
  });

  return NextResponse.json(result);
}

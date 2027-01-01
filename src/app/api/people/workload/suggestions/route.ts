import { NextResponse } from "next/server";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";
import { prisma } from "@/lib/db/client";

interface Suggestion {
  type: "REASSIGN" | "EXTEND_DEADLINE";
  taskId: string;
  taskTitle: string;
  fromMemberId: string;
  fromMemberName: string;
  toMemberId?: string;
  toMemberName?: string;
  reason: string;
  ruleTriggered: string;
  inputs: Record<string, number | string>;
}

export async function GET() {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;

  const [members, org] = await Promise.all([
    prisma.organizationMember.findMany({
      where: { organizationId: ctx.organizationId, status: "ACTIVE" },
      select: {
        id: true,
        weeklyCapacityHours: true,
        user: { select: { id: true, name: true } },
      },
      take: 500,
    }),
    prisma.organization.findUnique({
      where: { id: ctx.organizationId },
      select: { overloadThresholdPct: true },
    }),
  ]);

  const overloadThreshold = org?.overloadThresholdPct ?? 100;
  const now = new Date();
  const memberIds = members.map((m) => m.id);

  const tasks = await prisma.task.findMany({
    where: {
      ownerMemberId: { in: memberIds },
      project: { organizationId: ctx.organizationId },
      statusCategory: { notIn: ["COMPLETED", "CANCELLED"] },
    },
    select: {
      id: true,
      title: true,
      ownerMemberId: true,
      estimatedHours: true,
      dueDate: true,
      priority: true,
    },
    orderBy: { priority: "asc" },
  });

  // Compute utilization per member
  const capacityConfigs = await prisma.capacityConfig.findMany({
    where: {
      organizationId: ctx.organizationId,
      effectiveFrom: { lte: now },
      OR: [{ effectiveTo: null }, { effectiveTo: { gt: now } }],
    },
    orderBy: { effectiveFrom: "desc" },
    select: { memberId: true, weeklyHours: true, nonProjectPct: true },
  });
  const configMap = new Map<string, { weeklyHours: number; nonProjectPct: number }>();
  for (const c of capacityConfigs) {
    if (!configMap.has(c.memberId)) configMap.set(c.memberId, c);
  }

  const hoursMap = new Map<string, number>();
  for (const t of tasks) {
    if (!t.ownerMemberId) continue;
    hoursMap.set(t.ownerMemberId, (hoursMap.get(t.ownerMemberId) ?? 0) + Number(t.estimatedHours ?? 0));
  }

  function getEffectiveHours(memberId: string): number {
    const cfg = configMap.get(memberId);
    const base = cfg?.weeklyHours ?? members.find((m) => m.id === memberId)?.weeklyCapacityHours ?? 40;
    const nonProjectPct = cfg?.nonProjectPct ?? 0;
    return base * (1 - nonProjectPct / 100);
  }

  const overloaded = members.filter((m) => {
    const hours = hoursMap.get(m.id) ?? 0;
    const cap = getEffectiveHours(m.id);
    return cap > 0 && (hours / cap) * 100 > overloadThreshold;
  });

  const underloaded = members.filter((m) => {
    const hours = hoursMap.get(m.id) ?? 0;
    const cap = getEffectiveHours(m.id);
    return cap > 0 && (hours / cap) * 100 < 80;
  });

  const suggestions: Suggestion[] = [];

  for (const overloadedMember of overloaded) {
    const cap = getEffectiveHours(overloadedMember.id);
    const hours = hoursMap.get(overloadedMember.id) ?? 0;
    const utilizationPct = Math.round((hours / cap) * 100);

    // Find re-assignable tasks (MEDIUM/LOW priority, not overdue)
    const candidateTasks = tasks.filter(
      (t) =>
        t.ownerMemberId === overloadedMember.id &&
        (t.priority === "MEDIUM" || t.priority === "LOW") &&
        (!t.dueDate || t.dueDate > now),
    );

    // Suggest reassignment to least-loaded underloaded member with capacity
    const bestTarget = underloaded
      .filter((m) => m.id !== overloadedMember.id)
      .sort((a, b) => (hoursMap.get(a.id) ?? 0) - (hoursMap.get(b.id) ?? 0))[0];

    for (const task of candidateTasks.slice(0, 2)) {
      if (bestTarget) {
        suggestions.push({
          type: "REASSIGN",
          taskId: task.id,
          taskTitle: task.title,
          fromMemberId: overloadedMember.id,
          fromMemberName: overloadedMember.user.name ?? overloadedMember.user.id,
          toMemberId: bestTarget.id,
          toMemberName: bestTarget.user.name ?? bestTarget.user.id,
          reason: `${overloadedMember.user.name ?? "Member"} is at ${utilizationPct}% utilisation; ${bestTarget.user.name ?? "target"} has capacity`,
          ruleTriggered: "utilisation > overloadThresholdPct",
          inputs: {
            utilizationPct,
            overloadThreshold,
            toMemberUtilPct: Math.round(((hoursMap.get(bestTarget.id) ?? 0) / getEffectiveHours(bestTarget.id)) * 100),
          },
        });
      } else if (task.dueDate) {
        // No underloaded target — suggest extending deadline instead
        suggestions.push({
          type: "EXTEND_DEADLINE",
          taskId: task.id,
          taskTitle: task.title,
          fromMemberId: overloadedMember.id,
          fromMemberName: overloadedMember.user.name ?? overloadedMember.user.id,
          reason: `${overloadedMember.user.name ?? "Member"} is at ${utilizationPct}% utilisation and no underloaded team member is available`,
          ruleTriggered: "utilisation > overloadThresholdPct AND no_available_target",
          inputs: { utilizationPct, overloadThreshold },
        });
      }
    }
  }

  return NextResponse.json({ suggestions });
}

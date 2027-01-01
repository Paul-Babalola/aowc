import { prisma } from "@/lib/db/client";

interface HealthMetrics {
  totalTasks: number;
  overdueTasks: number;
  activeBlockers: number;
  progress: number;
  startDate: Date | null;
  targetDate: Date | null;
}

interface HealthConfig {
  atRiskOverduePct: number;
  offTrackOverduePct: number;
  atRiskBlockers: number;
  offTrackBlockers: number;
  progressBehindDays: number;
}

interface HealthResult {
  health: "ON_TRACK" | "AT_RISK" | "OFF_TRACK";
  reasons: string[];
}

const DEFAULT_CONFIG: HealthConfig = {
  atRiskOverduePct: 20,
  offTrackOverduePct: 40,
  atRiskBlockers: 2,
  offTrackBlockers: 5,
  progressBehindDays: 7,
};

export function calculateHealth(metrics: HealthMetrics, config: HealthConfig = DEFAULT_CONFIG): HealthResult {
  const reasons: string[] = [];
  let health: "ON_TRACK" | "AT_RISK" | "OFF_TRACK" = "ON_TRACK";

  const overduePct = metrics.totalTasks > 0
    ? (metrics.overdueTasks / metrics.totalTasks) * 100
    : 0;

  // Check OFF_TRACK conditions first (they take precedence)
  if (overduePct >= config.offTrackOverduePct) {
    health = "OFF_TRACK";
    reasons.push(`${Math.round(overduePct)}% of tasks are overdue (threshold: ${config.offTrackOverduePct}%)`);
  }
  if (metrics.activeBlockers >= config.offTrackBlockers) {
    health = "OFF_TRACK";
    reasons.push(`${metrics.activeBlockers} active blockers (threshold: ${config.offTrackBlockers})`);
  }

  // Check AT_RISK conditions (only if not already OFF_TRACK)
  if (health === "ON_TRACK") {
    if (overduePct >= config.atRiskOverduePct) {
      health = "AT_RISK";
      reasons.push(`${Math.round(overduePct)}% of tasks are overdue (threshold: ${config.atRiskOverduePct}%)`);
    }
    if (metrics.activeBlockers >= config.atRiskBlockers) {
      health = "AT_RISK";
      reasons.push(`${metrics.activeBlockers} active blockers (threshold: ${config.atRiskBlockers})`);
    }
  }

  // Progress behind schedule
  if (metrics.startDate && metrics.targetDate && health !== "OFF_TRACK") {
    const now = Date.now();
    const start = metrics.startDate.getTime();
    const end = metrics.targetDate.getTime();
    const elapsed = now - start;
    const totalDuration = end - start;

    if (totalDuration > 0 && elapsed > 0) {
      const expectedPct = Math.min(100, (elapsed / totalDuration) * 100);
      const behindByPct = expectedPct - metrics.progress;
      const behindByDays = (behindByPct / 100) * (totalDuration / 86_400_000);

      if (behindByDays >= config.progressBehindDays) {
        if (health === "ON_TRACK") health = "AT_RISK";
        reasons.push(`Progress is ${Math.round(behindByPct)}% behind schedule (${Math.round(behindByDays)} days)`);
      }
    }
  }

  return { health, reasons };
}

/** Recalculate health and persist if healthOverride is false. Creates a snapshot. */
export async function syncProjectHealth(
  projectId: string,
  actorId?: string,
  overrideReason?: string,
): Promise<void> {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: {
      organizationId: true,
      health: true,
      healthOverride: true,
      progress: true,
      startDate: true,
      targetDate: true,
      _count: {
        select: {
          tasks: true,
          blockers: { where: { resolvedAt: null } },
        },
      },
    },
  });
  if (!project) return;

  const now = new Date();
  const overdueTasks = await prisma.task.count({
    where: {
      projectId,
      dueDate: { lt: now },
      completedAt: null,
    },
  });

  const config = await prisma.orgHealthConfig.findUnique({
    where: { organizationId: project.organizationId },
  });

  const { health: calculatedHealth, reasons } = calculateHealth(
    {
      totalTasks: project._count.tasks,
      overdueTasks,
      activeBlockers: project._count.blockers,
      progress: project.progress,
      startDate: project.startDate,
      targetDate: project.targetDate,
    },
    config ?? DEFAULT_CONFIG,
  );

  const isOverride = project.healthOverride && !!actorId && !!overrideReason;
  const finalHealth = isOverride ? project.health : calculatedHealth;

  if (!project.healthOverride) {
    await prisma.project.update({
      where: { id: projectId },
      data: { health: calculatedHealth },
    });
  }

  await prisma.projectProgressSnapshot.create({
    data: {
      projectId,
      progress: project.progress,
      health: finalHealth,
      calculatedHealth,
      reasons,
      isOverride,
      overrideById: isOverride ? actorId : null,
      overrideReason: isOverride ? overrideReason : null,
    },
  });
}

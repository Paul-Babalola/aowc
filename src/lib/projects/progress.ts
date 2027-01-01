import { prisma } from "@/lib/db/client";

export interface ProgressResult {
  progress: number;
  mode: string;
  totalItems: number;
  completedItems: number;
}

export async function calculateProgress(
  projectId: string,
  mode: string,
): Promise<ProgressResult> {
  if (mode === "MANUAL") {
    const project = await prisma.project.findUnique({
      where: { id: projectId },
      select: { progress: true },
    });
    return { progress: project?.progress ?? 0, mode, totalItems: 0, completedItems: 0 };
  }

  if (mode === "MILESTONE_BASED") {
    const milestones = await prisma.milestone.findMany({
      where: { projectId },
      select: { status: true },
    });
    const total = milestones.length;
    const completed = milestones.filter((m) => m.status === "COMPLETED").length;
    const progress = total > 0 ? Math.round((completed / total) * 100) : 0;
    return { progress, mode, totalItems: total, completedItems: completed };
  }

  const tasks = await prisma.task.findMany({
    where: { projectId, parentId: null },
    select: { completedAt: true, weight: true },
  });

  const total = tasks.length;
  if (total === 0) return { progress: 0, mode, totalItems: 0, completedItems: 0 };

  if (mode === "WEIGHTED_TASK") {
    const totalWeight = tasks.reduce((s, t) => s + t.weight, 0);
    const completedWeight = tasks
      .filter((t) => t.completedAt != null)
      .reduce((s, t) => s + t.weight, 0);
    const progress = totalWeight > 0 ? Math.round((completedWeight / totalWeight) * 100) : 0;
    return { progress, mode, totalItems: total, completedItems: tasks.filter((t) => t.completedAt != null).length };
  }

  // TASK_BASED (default)
  const completed = tasks.filter((t) => t.completedAt != null).length;
  return { progress: Math.round((completed / total) * 100), mode, totalItems: total, completedItems: completed };
}

/** Recalculate progress and persist to Project. Returns computed progress (0–100). */
export async function syncProjectProgress(projectId: string): Promise<number> {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: { progressMode: true },
  });
  if (!project) return 0;

  const result = await calculateProgress(projectId, project.progressMode);

  if (project.progressMode !== "MANUAL") {
    await prisma.project.update({
      where: { id: projectId },
      data: { progress: result.progress },
    });
  }

  return result.progress;
}

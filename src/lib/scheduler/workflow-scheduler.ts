import { Cron } from "croner";
import { prisma } from "@/lib/db/client";

export function getNextRunDate(cronExpr: string, timezone = "UTC"): Date | null {
  try {
    const job = new Cron(cronExpr, { timezone, paused: true });
    return job.nextRun() ?? null;
  } catch {
    return null;
  }
}

export function isValidCron(expr: string): boolean {
  try {
    new Cron(expr, { paused: true });
    return true;
  } catch {
    return false;
  }
}

export async function processDueWorkflowSchedules(): Promise<{ triggered: number; errors: number }> {
  const now = new Date();
  let triggered = 0;
  let errors = 0;

  const dueSchedules = await prisma.workflowSchedule.findMany({
    where: {
      isActive: true,
      nextRunAt: { lte: now },
      definition: { status: { in: ["ACTIVE", "PUBLISHED"] } },
    },
    include: {
      definition: { select: { id: true, stepsJson: true, name: true } },
    },
  });

  for (const schedule of dueSchedules) {
    try {
      const steps = (schedule.definition.stepsJson as Array<{ id: string }>) ?? [];
      const firstStepId = steps[0]?.id ?? null;
      const nextRun = getNextRunDate(schedule.cronExpr, schedule.timezone);

      // Wrap instance creation and schedule advancement in a transaction so a
      // partial failure cannot leave nextRunAt un-advanced (which would cause
      // duplicate instances on the next cron tick).
      // Idempotency key: one instance per schedule per 1-minute window
      const windowKey = `sched-${schedule.id}-${now.toISOString().slice(0, 16)}`;

      await prisma.$transaction([
        prisma.workflowInstance.create({
          data: {
            definitionId: schedule.definitionId,
            idempotencyKey: windowKey,
            triggeredBy: schedule.createdById,
            status: "RUNNING",
            triggerType: "SCHEDULED",
            currentStep: firstStepId,
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            definitionSnapshot: schedule.definition.stepsJson as any,
            stateJson: { triggeredBySchedule: schedule.id, cronExpr: schedule.cronExpr },
          },
        }),
        prisma.workflowSchedule.update({
          where: { id: schedule.id },
          data: { lastRunAt: now, nextRunAt: nextRun },
        }),
      ]);

      triggered++;
    } catch (err) {
      const msg = String(err);
      if (msg.includes("Unique constraint") && msg.includes("idempotencyKey")) {
        // Already triggered in this window — not an error
        continue;
      }
      errors++;
      console.error("[workflow-scheduler] failed to trigger schedule:", schedule.id, err);
    }
  }

  return { triggered, errors };
}

import { prisma } from "@/lib/db/client";
import { writeAudit } from "@/lib/db/audit";
import { addBusinessHours, type CalendarConfig } from "@/lib/sla/business-time";

const DEFAULT_CALENDAR: CalendarConfig = {
  timezone: "UTC",
  workdayStart: "09:00",
  workdayEnd: "17:00",
  workDays: [1, 2, 3, 4, 5],
  holidays: [],
};

export function computeSlaDeadline(hours: number, cal?: CalendarConfig): Date {
  return addBusinessHours(new Date(), hours, cal ?? DEFAULT_CALENDAR);
}

export interface WorkflowStep {
  id: string;
  name: string;
  type: "TASK" | "APPROVAL" | "NOTIFICATION" | "CONDITION" | "WAIT" | "INTEGRATION" | "PARALLEL";
  description?: string;
  assigneeRole?: string;
  dependsOn?: string[];
  approvalRequired?: boolean;
  slaHours?: number;
  // CONDITION fields
  conditionTrueBranch?: string;
  conditionFalseBranch?: string;
  // PARALLEL fields
  parallelBranches?: string[];
  joinAfter?: string;
  joinRule?: "ALL" | "ANY" | "QUORUM";
  quorumCount?: number;
}

interface InstanceState {
  completedSteps?: string[];
  parallelActive?: string[];
  parallelCompleted?: string[];
  approvals?: Record<string, { approvedBy: string; at: string; note?: string }>;
}

// Retry delays in milliseconds: 1m, 5m, 30m, 4h, then dead-letter
const RETRY_DELAYS_MS = [60_000, 300_000, 1_800_000, 14_400_000];

export function nextRetryDelay(retryCount: number): number | null {
  return retryCount < RETRY_DELAYS_MS.length ? RETRY_DELAYS_MS[retryCount] : null;
}

function findNextStep(steps: WorkflowStep[], currentStepId: string, note?: string): string | null {
  const idx = steps.findIndex((s) => s.id === currentStepId);
  if (idx < 0) return null;
  const current = steps[idx];

  if (current.type === "CONDITION") {
    const branch = note === "true" ? current.conditionTrueBranch : current.conditionFalseBranch;
    if (branch && steps.find((s) => s.id === branch)) return branch;
  }

  if (idx + 1 < steps.length) return steps[idx + 1].id;
  return null;
}

function joinConditionMet(
  step: WorkflowStep,
  parallelActive: string[],
  parallelCompleted: string[],
): boolean {
  const rule = step.joinRule ?? "ALL";
  const total = parallelActive.length;
  const done = parallelCompleted.length;
  if (rule === "ANY") return done >= 1;
  if (rule === "QUORUM") return done >= (step.quorumCount ?? Math.ceil(total / 2));
  return done >= total; // ALL (default)
}

export async function advanceInstance(instanceId: string, actorId?: string, note?: string): Promise<void> {
  const instance = await prisma.workflowInstance.findUnique({
    where: { id: instanceId },
    include: { definition: true },
  });
  if (!instance) return;
  if (instance.status === "COMPLETED" || instance.status === "CANCELLED" || instance.status === "FAILED") return;

  // Use the frozen definition snapshot when available to prevent mid-run edits from changing behavior
  const steps = (
    (instance.definitionSnapshot as WorkflowStep[] | null) ??
    (instance.definition.stepsJson as WorkflowStep[] | null) ??
    []
  );

  if (steps.length === 0) {
    await prisma.workflowInstance.update({
      where: { id: instanceId },
      data: { status: "COMPLETED", completedAt: new Date(), stepSlaDeadline: null },
    });
    return;
  }

  const state = (instance.stateJson as InstanceState | null) ?? {};
  const completedStepIds = new Set<string>(state.completedSteps ?? []);

  // Handle PARALLEL: if currentStep is in parallelActive, check join condition
  if (instance.currentStep && state.parallelActive?.length) {
    const remaining = state.parallelActive.filter((id) => !completedStepIds.has(id));

    // Find the PARALLEL step that owns these branches
    const parallelStep = steps.find((s) => s.parallelBranches?.some((b) => state.parallelActive!.includes(b)));
    const joinMet = parallelStep
      ? joinConditionMet(parallelStep, state.parallelActive, state.parallelCompleted ?? [])
      : remaining.length === 0;

    if (!joinMet) {
      // More branches needed — move to next uncompleted branch
      const nextBranch = remaining[0];
      const branchStep = nextBranch ? steps.find((s) => s.id === nextBranch) : undefined;
      if (branchStep) {
        const slaDue = branchStep.slaHours ? computeSlaDeadline(branchStep.slaHours) : null;
        await prisma.workflowInstance.update({
          where: { id: instanceId },
          data: { currentStep: nextBranch, status: "RUNNING", stepSlaDeadline: slaDue },
        });
        await prisma.workflowStepHistory.create({
          data: { instanceId, stepId: nextBranch, action: "started", actorId: actorId ?? null, note: branchStep.name },
        });
        return;
      }
    }

    // Join condition met — advance to joinAfter step or next sequential step
    const joinStepId = parallelStep?.joinAfter
      ? steps.find((s) => s.id === parallelStep.joinAfter)?.id
      : findNextStep(steps, parallelStep?.id ?? "", note);

    if (!joinStepId) {
      await prisma.workflowInstance.update({
        where: { id: instanceId },
        data: { status: "COMPLETED", completedAt: new Date(), stateJson: { ...state, parallelActive: [] }, stepSlaDeadline: null },
      });
      await prisma.workflowStepHistory.create({
        data: { instanceId, stepId: "system", action: "completed", actorId: actorId ?? null },
      });
      return;
    }

    const joinStep = steps.find((s) => s.id === joinStepId);
    const slaDue = joinStep?.slaHours ? computeSlaDeadline(joinStep.slaHours) : null;
    await prisma.workflowInstance.update({
      where: { id: instanceId },
      data: { currentStep: joinStepId, status: "RUNNING", stateJson: { ...state, parallelActive: [] }, stepSlaDeadline: slaDue },
    });
    if (joinStep) {
      await prisma.workflowStepHistory.create({
        data: { instanceId, stepId: joinStepId, action: "started", actorId: actorId ?? null, note: joinStep.name },
      });
    }
    return;
  }

  // Sequential (or branched for CONDITION)
  const prevStepId = instance.currentStep;
  const nextStepId = prevStepId
    ? findNextStep(steps, prevStepId, note)
    : steps.find((s) => !completedStepIds.has(s.id))?.id ?? null;

  if (!nextStepId) {
    await prisma.workflowInstance.update({
      where: { id: instanceId },
      data: { status: "COMPLETED", completedAt: new Date(), stepSlaDeadline: null },
    });
    await prisma.workflowStepHistory.create({
      data: { instanceId, stepId: "system", action: "completed", actorId: actorId ?? null },
    });
    return;
  }

  const nextStep = steps.find((s) => s.id === nextStepId);
  if (!nextStep) return;

  // PARALLEL: activate all branches simultaneously
  if (nextStep.type === "PARALLEL" && nextStep.parallelBranches?.length) {
    const firstBranchId = nextStep.parallelBranches[0];
    const firstBranch = firstBranchId ? steps.find((s) => s.id === firstBranchId) : undefined;
    const slaDue = firstBranch?.slaHours ? computeSlaDeadline(firstBranch.slaHours) : null;
    await prisma.workflowInstance.update({
      where: { id: instanceId },
      data: {
        currentStep: firstBranchId ?? nextStepId,
        status: "RUNNING",
        stateJson: { ...state, parallelActive: nextStep.parallelBranches, parallelCompleted: [] },
        stepSlaDeadline: slaDue,
      },
    });
    if (firstBranch) {
      await prisma.workflowStepHistory.create({
        data: { instanceId, stepId: nextStep.id, action: "started", actorId: actorId ?? null, note: `Parallel: ${nextStep.name}` },
      });
    }
    return;
  }

  const needsApproval = nextStep.type === "APPROVAL" || nextStep.approvalRequired;
  const slaDueAt = nextStep.slaHours ? computeSlaDeadline(nextStep.slaHours) : null;

  await prisma.workflowInstance.update({
    where: { id: instanceId },
    data: {
      currentStep: nextStepId,
      status: needsApproval ? "WAITING_APPROVAL" : "RUNNING",
      stepSlaDeadline: slaDueAt,
    },
  });

  await prisma.workflowStepHistory.create({
    data: {
      instanceId,
      stepId: nextStepId,
      action: "started",
      actorId: actorId ?? null,
      note: slaDueAt
        ? `${nextStep.name} · SLA due ${slaDueAt.toISOString()}`
        : nextStep.name,
    },
  });
}

export async function completeCurrentStep(
  instanceId: string,
  actorId: string,
  organizationId: string,
  note?: string,
): Promise<{ error?: string }> {
  let currentStepId: string | null = null;

  try {
    await prisma.$transaction(async (tx) => {
      // Row-level lock prevents concurrent completions of the same step
      await tx.$queryRaw`SELECT id FROM "WorkflowInstance" WHERE id = ${instanceId} FOR UPDATE`;

      const instance = await tx.workflowInstance.findUnique({
        where: { id: instanceId },
        include: { definition: true },
      });
      if (!instance) throw new Error("Instance not found");
      if (!["RUNNING", "WAITING_APPROVAL"].includes(instance.status)) {
        throw new Error(`Cannot complete a step on an instance with status ${instance.status}`);
      }
      if (!instance.currentStep) throw new Error("No active step");

      currentStepId = instance.currentStep;

      // Use snapshot if available
      const steps = (
        (instance.definitionSnapshot as WorkflowStep[] | null) ??
        (instance.definition.stepsJson as WorkflowStep[] | null) ??
        []
      );
      const currentStep = steps.find((s) => s.id === instance.currentStep);
      const state = (instance.stateJson as InstanceState | null) ?? {};
      const completedSteps = [...(state.completedSteps ?? []), instance.currentStep];

      let updatedState: InstanceState = { ...state, completedSteps };

      if (currentStep?.type === "APPROVAL") {
        const approvals = state.approvals ?? {};
        approvals[instance.currentStep] = { approvedBy: actorId, at: new Date().toISOString(), note };
        updatedState = { ...updatedState, approvals };
      }

      if (state.parallelActive?.includes(instance.currentStep)) {
        const parallelCompleted = [...(state.parallelCompleted ?? []), instance.currentStep];
        updatedState = { ...updatedState, parallelCompleted };
      }

      await tx.workflowInstance.update({
        where: { id: instanceId },
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        data: { stateJson: updatedState as any },
      });

      await tx.workflowStepHistory.create({
        data: { instanceId, stepId: instance.currentStep, action: "completed", actorId, note },
      });
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Unknown error";
    return { error: msg };
  }

  await writeAudit({
    organizationId,
    actorId,
    action: "workflow.step.completed",
    resourceType: "WorkflowInstance",
    resourceId: instanceId,
    diff: { stepId: currentStepId },
  });

  await advanceInstance(instanceId, actorId, note);
  return {};
}

/** Schedule a retry for a failed instance. Returns false if max retries exceeded (caller should mark FAILED). */
export async function scheduleRetry(instanceId: string): Promise<boolean> {
  const instance = await prisma.workflowInstance.findUnique({
    where: { id: instanceId },
    select: { retryCount: true },
  });
  if (!instance) return false;

  const delayMs = nextRetryDelay(instance.retryCount);
  if (delayMs === null) return false; // Exhausted

  await prisma.workflowInstance.update({
    where: { id: instanceId },
    data: {
      retryCount: { increment: 1 },
      nextRetryAt: new Date(Date.now() + delayMs),
      status: "RUNNING",
    },
  });
  return true;
}

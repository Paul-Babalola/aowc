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
  slaHours?: number; // business hours until this step is overdue
  // CONDITION fields
  conditionTrueBranch?: string;
  conditionFalseBranch?: string;
  // PARALLEL fields
  parallelBranches?: string[];
  joinAfter?: string;
}

interface InstanceState {
  completedSteps?: string[];
  parallelActive?: string[];
  parallelCompleted?: string[];
  approvals?: Record<string, { approvedBy: string; at: string; note?: string }>;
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

export async function advanceInstance(instanceId: string, actorId?: string, note?: string): Promise<void> {
  const instance = await prisma.workflowInstance.findUnique({
    where: { id: instanceId },
    include: { definition: true },
  });
  if (!instance) return;
  if (instance.status === "COMPLETED" || instance.status === "CANCELLED" || instance.status === "FAILED") return;

  const steps = (instance.definition.stepsJson as WorkflowStep[] | null) ?? [];
  if (steps.length === 0) {
    await prisma.workflowInstance.update({
      where: { id: instanceId },
      data: { status: "COMPLETED", completedAt: new Date() },
    });
    return;
  }

  const state = (instance.stateJson as InstanceState | null) ?? {};
  const completedStepIds = new Set<string>(state.completedSteps ?? []);

  // Handle PARALLEL: if currentStep is in parallelActive, check if all branches done
  if (instance.currentStep && state.parallelActive?.length) {
    const remaining = state.parallelActive.filter((id) => !completedStepIds.has(id));
    if (remaining.length > 0) {
      // More parallel branches to complete — set to next uncompleted branch
      const nextBranch = remaining[0];
      const branchStep = steps.find((s) => s.id === nextBranch);
      if (branchStep) {
        await prisma.workflowInstance.update({
          where: { id: instanceId },
          data: { currentStep: nextBranch, status: "RUNNING" },
        });
        await prisma.workflowStepHistory.create({
          data: { instanceId, stepId: nextBranch, action: "started", actorId: actorId ?? null, note: branchStep.name },
        });
        return;
      }
    }
    // All parallel branches done — find the PARALLEL step and go to its joinAfter or next
    const parallelStepId = state.parallelActive[0];
    const parallelStep = steps.find((s) => s.parallelBranches?.includes(parallelStepId));
    const joinStepId = parallelStep?.joinAfter
      ? steps.find((s) => s.id === parallelStep.joinAfter)?.id
      : findNextStep(steps, parallelStep?.id ?? "", note);

    if (!joinStepId) {
      await prisma.workflowInstance.update({
        where: { id: instanceId },
        data: { status: "COMPLETED", completedAt: new Date(), stateJson: { ...state, parallelActive: [] } },
      });
      await prisma.workflowStepHistory.create({
        data: { instanceId, stepId: "system", action: "completed", actorId: actorId ?? null },
      });
      return;
    }

    const joinStep = steps.find((s) => s.id === joinStepId);
    await prisma.workflowInstance.update({
      where: { id: instanceId },
      data: { currentStep: joinStepId, status: "RUNNING", stateJson: { ...state, parallelActive: [] } },
    });
    if (joinStep) {
      await prisma.workflowStepHistory.create({
        data: { instanceId, stepId: joinStepId, action: "started", actorId: actorId ?? null, note: joinStep.name },
      });
    }
    return;
  }

  // Find next step sequentially (or branched for CONDITION)
  const prevStepId = instance.currentStep;
  const nextStepId = prevStepId
    ? findNextStep(steps, prevStepId, note)
    : steps.find((s) => !completedStepIds.has(s.id))?.id ?? null;

  if (!nextStepId) {
    // All steps done
    await prisma.workflowInstance.update({
      where: { id: instanceId },
      data: { status: "COMPLETED", completedAt: new Date() },
    });
    await prisma.workflowStepHistory.create({
      data: { instanceId, stepId: "system", action: "completed", actorId: actorId ?? null },
    });
    return;
  }

  const nextStep = steps.find((s) => s.id === nextStepId);
  if (!nextStep) return;

  // If PARALLEL, activate all branches simultaneously
  if (nextStep.type === "PARALLEL" && nextStep.parallelBranches?.length) {
    const firstBranchId = nextStep.parallelBranches[0];
    const firstBranch = steps.find((s) => s.id === firstBranchId);
    await prisma.workflowInstance.update({
      where: { id: instanceId },
      data: {
        currentStep: firstBranchId ?? nextStepId,
        status: "RUNNING",
        stateJson: { ...state, parallelActive: nextStep.parallelBranches, parallelCompleted: [] },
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
  const instance = await prisma.workflowInstance.findUnique({
    where: { id: instanceId },
    include: { definition: true },
  });
  if (!instance) return { error: "Instance not found" };
  if (!["RUNNING", "WAITING_APPROVAL"].includes(instance.status)) {
    return { error: `Cannot complete a step on an instance with status ${instance.status}` };
  }
  if (!instance.currentStep) return { error: "No active step" };

  const steps = (instance.definition.stepsJson as WorkflowStep[] | null) ?? [];
  const currentStep = steps.find((s) => s.id === instance.currentStep);
  const state = (instance.stateJson as InstanceState | null) ?? {};
  const completedSteps = [...(state.completedSteps ?? []), instance.currentStep];

  let updatedState: InstanceState = { ...state, completedSteps };

  // Track APPROVAL
  if (currentStep?.type === "APPROVAL") {
    const approvals = state.approvals ?? {};
    approvals[instance.currentStep] = { approvedBy: actorId, at: new Date().toISOString(), note };
    updatedState = { ...updatedState, approvals };
  }

  // Track PARALLEL branch completion
  if (state.parallelActive?.includes(instance.currentStep)) {
    const parallelCompleted = [...(state.parallelCompleted ?? []), instance.currentStep];
    updatedState = { ...updatedState, parallelCompleted };
  }

  await prisma.workflowInstance.update({
    where: { id: instanceId },
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    data: { stateJson: updatedState as any },
  });

  await prisma.workflowStepHistory.create({
    data: { instanceId, stepId: instance.currentStep, action: "completed", actorId, note },
  });

  await writeAudit({
    organizationId,
    actorId,
    action: "workflow.step.completed",
    resourceType: "WorkflowInstance",
    resourceId: instanceId,
    diff: { stepId: instance.currentStep },
  });

  await advanceInstance(instanceId, actorId, note);
  return {};
}

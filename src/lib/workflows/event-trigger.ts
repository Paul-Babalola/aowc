import { prisma } from "@/lib/db/client";

export type TriggerEventType =
  | "task.created"
  | "task.completed"
  | "proposal.submitted"
  | "proposal.approved"
  | "project.created"
  | "project.completed";

interface TriggerPayload {
  organizationId: string;
  triggeredBy: string;
  [key: string]: unknown;
}

interface TriggerCondition {
  field: string;
  operator: string;
  value: string;
}

function evaluateConditions(conditions: TriggerCondition[], payload: TriggerPayload): boolean {
  if (!conditions.length) return true;
  return conditions.every((c) => {
    const v = String((payload as Record<string, unknown>)[c.field] ?? "").toLowerCase();
    const cv = c.value.toLowerCase();
    if (c.operator === "equals") return v === cv;
    if (c.operator === "contains") return v.includes(cv);
    if (c.operator === "starts_with") return v.startsWith(cv);
    return true;
  });
}

/** Fire event triggers. Call with void — never awaited in request path. */
export async function fireEventTriggers(
  eventType: TriggerEventType,
  payload: TriggerPayload,
): Promise<void> {
  try {
    const triggers = await prisma.workflowTrigger.findMany({
      where: {
        eventType,
        isActive: true,
        definition: { organizationId: payload.organizationId, status: "ACTIVE" },
      },
      include: { definition: { select: { id: true, stepsJson: true } } },
    });

    for (const trigger of triggers) {
      const conditions = (trigger.conditions as unknown as TriggerCondition[]) ?? [];
      if (!evaluateConditions(conditions, payload)) continue;

      const steps = (trigger.definition.stepsJson as Array<{ id: string }>) ?? [];
      const firstStepId = steps[0]?.id ?? null;

      const { triggeredBy, organizationId: _orgId, ...rest } = payload;
      await prisma.workflowInstance.create({
        data: {
          definitionId: trigger.definitionId,
          triggeredBy,
          status: "RUNNING",
          triggerType: "EVENT",
          currentStep: firstStepId,
          stateJson: { triggeredByEvent: eventType, payload: rest as Record<string, string | number | boolean | null> },
        },
      });
    }
  } catch {
    // Fire-and-forget: never surface errors to callers
  }
}

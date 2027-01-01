import { createHash } from "crypto";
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

function hashPayload(triggerId: string, eventType: string, payload: TriggerPayload): string {
  const stable = JSON.stringify(
    Object.fromEntries(
      Object.entries(payload)
        .filter(([k]) => k !== "triggeredBy" && k !== "organizationId")
        .sort(([a], [b]) => a.localeCompare(b)),
    ),
  );
  return createHash("sha256")
    .update(`${triggerId}:${eventType}:${stable}`)
    .digest("hex");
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
      const matched = evaluateConditions(conditions, payload);
      const idempotencyKey = hashPayload(trigger.id, eventType, payload);

      if (!matched) {
        await prisma.workflowTriggerLog.create({
          data: {
            triggerId: trigger.id,
            eventType,
            payloadHash: idempotencyKey,
            matched: false,
            skipReason: "conditions_not_met",
          },
        }).catch(() => {});
        continue;
      }

      // Idempotency: skip if an instance with this key already exists
      const existing = await prisma.workflowInstance.findUnique({
        where: { idempotencyKey },
        select: { id: true },
      });
      if (existing) {
        await prisma.workflowTriggerLog.create({
          data: {
            triggerId: trigger.id,
            eventType,
            payloadHash: idempotencyKey,
            matched: true,
            skipReason: "duplicate",
            instanceId: existing.id,
          },
        }).catch(() => {});
        continue;
      }

      const steps = (trigger.definition.stepsJson as Array<{ id: string }>) ?? [];
      const firstStepId = steps[0]?.id ?? null;
      const { triggeredBy, organizationId: _, ...rest } = payload;

      const instance = await prisma.workflowInstance.create({
        data: {
          definitionId: trigger.definitionId,
          idempotencyKey,
          triggeredBy,
          status: "RUNNING",
          triggerType: "EVENT",
          currentStep: firstStepId,
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          definitionSnapshot: trigger.definition.stepsJson as any,
          stateJson: { triggeredByEvent: eventType, payload: rest as Record<string, string | number | boolean | null> },
        },
      });

      await prisma.workflowTriggerLog.create({
        data: {
          triggerId: trigger.id,
          eventType,
          payloadHash: idempotencyKey,
          matched: true,
          instanceId: instance.id,
        },
      }).catch(() => {});
    }
  } catch {
    // Fire-and-forget: never surface errors to callers
  }
}

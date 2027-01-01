import { NextResponse } from "next/server";
import { processDueWorkflowSchedules } from "@/lib/scheduler/workflow-scheduler";
import { prisma } from "@/lib/db/client";
import { createNotification } from "@/lib/notifications/send";

async function monitorSlaOverdue(): Promise<{ flagged: number; errors: number }> {
  const now = new Date();
  let flagged = 0;
  let errors = 0;

  const overdue = await prisma.workflowInstance.findMany({
    where: {
      status: { in: ["RUNNING", "WAITING_APPROVAL"] },
      stepSlaDeadline: { lt: now },
    },
    include: { definition: { select: { organizationId: true, name: true } } },
    take: 100,
  });

  for (const instance of overdue) {
    try {
      // Check that no OVERDUE exception already exists for this step
      const existing = await prisma.workflowException.findFirst({
        where: { instanceId: instance.id, stepId: instance.currentStep ?? undefined, type: "OVERDUE", status: { in: ["OPEN", "IN_PROGRESS"] } },
        select: { id: true },
      });
      if (existing) continue;

      await prisma.workflowException.create({
        data: {
          instanceId: instance.id,
          stepId: instance.currentStep,
          type: "OVERDUE",
          description: `Step SLA deadline passed at ${instance.stepSlaDeadline?.toISOString() ?? "unknown"}`,
        },
      });

      // Clear the stepSlaDeadline so this instance is not re-flagged next run
      await prisma.workflowInstance.update({
        where: { id: instance.id },
        data: { stepSlaDeadline: null },
      });

      // Notify the triggered-by member
      if (instance.triggeredBy && instance.definition?.organizationId) {
        await createNotification({
          organizationId: instance.definition.organizationId,
          recipientId: instance.triggeredBy,
          type: "workflow.sla_overdue",
          title: "Workflow step SLA overdue",
          body: `A step in workflow "${instance.definition.name}" has passed its SLA deadline.`,
          link: `/workflows/instances/${instance.id}`,
        }).catch(() => {});
      }

      flagged++;
    } catch {
      errors++;
    }
  }

  return { flagged, errors };
}

export async function GET(req: Request) {
  const authHeader = req.headers.get("authorization");
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [schedules, sla] = await Promise.all([
    processDueWorkflowSchedules(),
    monitorSlaOverdue(),
  ]);

  return NextResponse.json({ ...schedules, slaFlagged: sla.flagged, slaErrors: sla.errors });
}

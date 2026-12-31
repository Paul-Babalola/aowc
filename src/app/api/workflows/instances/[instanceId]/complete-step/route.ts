import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getOrgOrUnauthorized, isNextResponse } from "@/lib/workflows/get-org";
import { completeCurrentStep } from "@/lib/workflows/engine";
import { writeAudit } from "@/lib/db/audit";
import { sendNotification } from "@/lib/db/notify";
import { prisma } from "@/lib/db/client";

const schema = z.object({ note: z.string().optional() });

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ instanceId: string }> },
) {
  const ctx = await getOrgOrUnauthorized();
  if (isNextResponse(ctx)) return ctx;

  const { instanceId } = await params;
  const body = await req.json().catch(() => ({}));
  const { note } = schema.parse(body);

  const result = await completeCurrentStep(instanceId, ctx.userId, ctx.organizationId, note);
  if (result.error) {
    return NextResponse.json({ error: result.error }, { status: 400 });
  }

  await writeAudit({ organizationId: ctx.organizationId, actorId: ctx.userId, action: "workflow.step.completed", resourceType: "WorkflowInstance", resourceId: instanceId, diff: { note } });

  // Notify instance initiator if someone else completed the step
  void (async () => {
    const instance = await prisma.workflowInstance.findUnique({
      where: { id: instanceId },
      include: { definition: { select: { name: true } } },
    });
    if (instance?.triggeredBy && instance.triggeredBy !== ctx.userId) {
      void sendNotification({
        organizationId: ctx.organizationId,
        recipientId: instance.triggeredBy,
        senderId: ctx.userId,
        type: "workflow.step",
        title: instance.status === "COMPLETED" ? "Workflow completed" : "Workflow step completed",
        body: instance.definition.name,
        link: `/workflows/instances/${instanceId}`,
      });
    }
  })();

  return NextResponse.json({ ok: true });
}

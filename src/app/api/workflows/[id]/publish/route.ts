import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";
import { getOrgOrUnauthorized, isNextResponse } from "@/lib/workflows/get-org";
import { requirePermission, PERMISSIONS } from "@/lib/auth/permissions";
import { writeAudit } from "@/lib/db/audit";

export async function POST(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await getOrgOrUnauthorized();
  if (isNextResponse(ctx)) return ctx;
  const denied = requirePermission(ctx, PERMISSIONS.WORKFLOWS_PUBLISH);
  if (denied) return denied;

  const { id } = await params;

  const existing = await prisma.workflowDefinition.findFirst({
    where: { id, organizationId: ctx.organizationId },
  });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  if (existing.status === "ARCHIVED") {
    return NextResponse.json({ error: "Cannot publish an archived workflow" }, { status: 400 });
  }

  const definition = await prisma.workflowDefinition.update({
    where: { id },
    data: {
      status: "ACTIVE",
      publishedAt: new Date(),
      version: { increment: 1 },
    },
  });

  await writeAudit({
    organizationId: ctx.organizationId,
    actorId: ctx.userId,
    action: "workflow.published",
    resourceType: "WorkflowDefinition",
    resourceId: id,
    diff: { version: definition.version },
  });

  return NextResponse.json({ definition });
}

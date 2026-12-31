import { NextRequest, NextResponse } from "next/server";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";
import { requirePermission, PERMISSIONS } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db/client";
import { writeAudit } from "@/lib/db/audit";

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ policyId: string }> }) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;
  const denied = requirePermission(ctx, PERMISSIONS.SETTINGS_RETENTION);
  if (denied) return denied;
  const { policyId } = await params;

  const policy = await prisma.retentionPolicy.findFirst({
    where: { id: policyId, organizationId: ctx.organizationId },
  });
  if (!policy) return NextResponse.json({ error: "Not found" }, { status: 404 });

  await prisma.retentionPolicy.delete({ where: { id: policyId } });

  await writeAudit({ organizationId: ctx.organizationId, actorId: ctx.userId, action: "retention.policy.deleted", resourceType: "RetentionPolicy", resourceId: policyId });

  return NextResponse.json({ ok: true });
}

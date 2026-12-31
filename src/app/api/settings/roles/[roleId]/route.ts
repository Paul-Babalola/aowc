import { NextRequest, NextResponse } from "next/server";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";
import { requirePermission, PERMISSIONS } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db/client";
import { writeAudit } from "@/lib/db/audit";

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ roleId: string }> }) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;
  const denied = requirePermission(ctx, PERMISSIONS.ROLES_MANAGE);
  if (denied) return denied;
  const { roleId } = await params;

  const role = await prisma.orgRole.findFirst({
    where: { id: roleId, organizationId: ctx.organizationId },
  });
  if (!role) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (role.isSystem) return NextResponse.json({ error: "Cannot delete system roles" }, { status: 403 });

  await prisma.orgRole.delete({ where: { id: roleId } });

  await writeAudit({
    organizationId: ctx.organizationId,
    actorId: ctx.userId,
    action: "role.deleted",
    resourceType: "OrgRole",
    resourceId: roleId,
    diff: { name: role.name },
  });

  return NextResponse.json({ ok: true });
}

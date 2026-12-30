import { NextRequest, NextResponse } from "next/server";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";
import { prisma } from "@/lib/db/client";

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ roleId: string }> }) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;
  const { roleId } = await params;

  const role = await prisma.orgRole.findFirst({
    where: { id: roleId, organizationId: ctx.organizationId },
  });
  if (!role) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (role.isSystem) return NextResponse.json({ error: "Cannot delete system roles" }, { status: 403 });

  await prisma.orgRole.delete({ where: { id: roleId } });
  return NextResponse.json({ ok: true });
}

import { NextRequest, NextResponse } from "next/server";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";
import { prisma } from "@/lib/db/client";

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ policyId: string }> }) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;
  const { policyId } = await params;

  const policy = await prisma.retentionPolicy.findFirst({
    where: { id: policyId, organizationId: ctx.organizationId },
  });
  if (!policy) return NextResponse.json({ error: "Not found" }, { status: 404 });

  await prisma.retentionPolicy.delete({ where: { id: policyId } });
  return NextResponse.json({ ok: true });
}

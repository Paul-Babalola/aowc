import { NextRequest, NextResponse } from "next/server";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";
import { prisma } from "@/lib/db/client";

interface Params { params: Promise<{ configId: string }> }

export async function GET(_req: NextRequest, { params }: Params) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;

  const { configId } = await params;
  const config = await prisma.reportConfig.findFirst({
    where: { id: configId, organizationId: ctx.organizationId },
  });
  if (!config) return NextResponse.json({ error: "Not found" }, { status: 404 });

  return NextResponse.json(config);
}

export async function DELETE(_req: NextRequest, { params }: Params) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;

  const { configId } = await params;
  const config = await prisma.reportConfig.findFirst({
    where: { id: configId, organizationId: ctx.organizationId },
  });
  if (!config) return NextResponse.json({ error: "Not found" }, { status: 404 });

  await prisma.reportConfig.delete({ where: { id: configId } });

  return new NextResponse(null, { status: 204 });
}

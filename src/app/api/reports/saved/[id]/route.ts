import { NextRequest, NextResponse } from "next/server";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";
import { prisma } from "@/lib/db/client";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;

  const { id } = await params;
  const config = await prisma.reportConfig.findFirst({
    where: { id, organizationId: ctx.organizationId },
  });
  if (!config) return NextResponse.json({ error: "Not found" }, { status: 404 });

  return NextResponse.json(config);
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;

  const { id } = await params;
  const config = await prisma.reportConfig.findFirst({
    where: { id, organizationId: ctx.organizationId },
  });
  if (!config) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (config.createdById !== ctx.userId) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json().catch(() => ({}));
  const updated = await prisma.reportConfig.update({
    where: { id },
    data: {
      name: body.name ?? config.name,
      description: body.description ?? config.description,
      isShared: body.isShared ?? config.isShared,
      configJson: body.configJson ?? config.configJson,
    },
  });

  return NextResponse.json(updated);
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;

  const { id } = await params;
  const config = await prisma.reportConfig.findFirst({
    where: { id, organizationId: ctx.organizationId },
  });
  if (!config) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const perms: string[] = [];
  const member = await prisma.organizationMember.findFirst({
    where: { userId: ctx.userId, organizationId: ctx.organizationId },
    include: { role: true },
  });
  if (member) perms.push(...(member.role.permissions as string[]));
  const isAdmin = perms.includes("*") || perms.includes("MANAGE_ROLES");
  if (config.createdById !== ctx.userId && !isAdmin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  await prisma.reportConfig.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}

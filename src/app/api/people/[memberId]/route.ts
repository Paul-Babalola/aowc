import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/client";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";
import { requirePermission, PERMISSIONS } from "@/lib/auth/permissions";

const patchSchema = z.object({
  positionTitle: z.string().optional().nullable(),
  departmentId: z.string().optional().nullable(),
  roleId: z.string().optional(),
  status: z.enum(["ACTIVE", "INACTIVE", "SUSPENDED"]).optional(),
});

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ memberId: string }> },
) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;

  const { memberId } = await params;

  const member = await prisma.organizationMember.findFirst({
    where: { id: memberId, organizationId: ctx.organizationId },
    include: {
      user: { select: { id: true, name: true, email: true, avatarUrl: true } },
      role: true,
      department: true,
      team: true,
    },
  });

  if (!member) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(member);
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ memberId: string }> },
) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;
  const denied = requirePermission(ctx, PERMISSIONS.MEMBERS_REMOVE);
  if (denied) return denied;

  const { memberId } = await params;

  const existing = await prisma.organizationMember.findFirst({
    where: { id: memberId, organizationId: ctx.organizationId },
  });
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await req.json().catch(() => null);
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const updated = await prisma.organizationMember.update({
    where: { id: memberId },
    data: {
      ...(parsed.data.positionTitle !== undefined ? { positionTitle: parsed.data.positionTitle } : {}),
      ...(parsed.data.departmentId !== undefined ? { departmentId: parsed.data.departmentId } : {}),
      ...(parsed.data.roleId ? { roleId: parsed.data.roleId } : {}),
      ...(parsed.data.status ? { status: parsed.data.status } : {}),
    },
    include: {
      user: { select: { id: true, name: true, email: true, avatarUrl: true } },
      role: true,
      department: true,
    },
  });

  return NextResponse.json(updated);
}

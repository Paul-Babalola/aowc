import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/client";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";
import { requirePermission, PERMISSIONS } from "@/lib/auth/permissions";
import { writeAudit } from "@/lib/db/audit";

const patchSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  departmentId: z.string().optional(),
});

async function getTeamForOrg(teamId: string, organizationId: string) {
  return prisma.team.findFirst({
    where: { id: teamId, department: { organizationId } },
    include: {
      department: { select: { id: true, name: true } },
      members: {
        include: {
          user: { select: { id: true, name: true, email: true, avatarUrl: true } },
          role: { select: { id: true, name: true } },
        },
      },
    },
  });
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ teamId: string }> },
) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;

  const { teamId } = await params;
  const team = await getTeamForOrg(teamId, ctx.organizationId);
  if (!team) return NextResponse.json({ error: "Not found" }, { status: 404 });

  return NextResponse.json(team);
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ teamId: string }> },
) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;
  const denied = requirePermission(ctx, PERMISSIONS.TEAMS_MANAGE);
  if (denied) return denied;

  const { teamId } = await params;
  const existing = await getTeamForOrg(teamId, ctx.organizationId);
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await req.json().catch(() => null);
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const updated = await prisma.team.update({
    where: { id: teamId },
    data: parsed.data,
    include: { department: { select: { id: true, name: true } } },
  });

  await writeAudit({ organizationId: ctx.organizationId, actorId: ctx.userId, action: "team.updated", resourceType: "Team", resourceId: teamId, diff: parsed.data });

  return NextResponse.json(updated);
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ teamId: string }> },
) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;
  const denied = requirePermission(ctx, PERMISSIONS.TEAMS_MANAGE);
  if (denied) return denied;

  const { teamId } = await params;
  const existing = await getTeamForOrg(teamId, ctx.organizationId);
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

  await prisma.team.delete({ where: { id: teamId } });

  await writeAudit({ organizationId: ctx.organizationId, actorId: ctx.userId, action: "team.deleted", resourceType: "Team", resourceId: teamId });

  return NextResponse.json({ ok: true });
}

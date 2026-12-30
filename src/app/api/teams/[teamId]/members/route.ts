import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/client";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";

const addSchema = z.object({ memberId: z.string().min(1) });

async function verifyTeamOrg(teamId: string, organizationId: string) {
  return prisma.team.findFirst({
    where: { id: teamId, department: { organizationId } },
  });
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ teamId: string }> },
) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;

  const { teamId } = await params;
  if (!(await verifyTeamOrg(teamId, ctx.organizationId))) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const members = await prisma.organizationMember.findMany({
    where: { teamId, organizationId: ctx.organizationId },
    include: {
      user: { select: { id: true, name: true, email: true, avatarUrl: true } },
      role: { select: { id: true, name: true } },
    },
  });

  return NextResponse.json(members);
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ teamId: string }> },
) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;

  const { teamId } = await params;
  if (!(await verifyTeamOrg(teamId, ctx.organizationId))) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const body = await req.json().catch(() => null);
  const parsed = addSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const member = await prisma.organizationMember.findFirst({
    where: { id: parsed.data.memberId, organizationId: ctx.organizationId },
  });
  if (!member) return NextResponse.json({ error: "Member not found" }, { status: 404 });

  const updated = await prisma.organizationMember.update({
    where: { id: parsed.data.memberId },
    data: { teamId },
  });

  return NextResponse.json(updated, { status: 201 });
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ teamId: string }> },
) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;

  const { teamId } = await params;
  if (!(await verifyTeamOrg(teamId, ctx.organizationId))) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const { searchParams } = new URL(req.url);
  const memberId = searchParams.get("memberId");
  if (!memberId) return NextResponse.json({ error: "memberId required" }, { status: 400 });

  const member = await prisma.organizationMember.findFirst({
    where: { id: memberId, teamId, organizationId: ctx.organizationId },
  });
  if (!member) return NextResponse.json({ error: "Not found" }, { status: 404 });

  await prisma.organizationMember.update({
    where: { id: memberId },
    data: { teamId: null },
  });

  return NextResponse.json({ ok: true });
}

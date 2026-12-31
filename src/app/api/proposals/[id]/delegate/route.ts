import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";
import { prisma } from "@/lib/db/client";
import { writeAudit } from "@/lib/db/audit";
import { sendNotification } from "@/lib/db/notify";

const schema = z.object({
  toMemberId: z.string(),
  reason: z.string().optional(),
  expiresAt: z.string().datetime({ offset: true }).optional().nullable(),
});

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;

  const { id } = await params;
  const proposal = await prisma.proposal.findFirst({
    where: { id, organizationId: ctx.organizationId },
    select: { id: true, title: true, currentLevel: true, routeJson: true, submittedById: true },
  });
  if (!proposal) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await req.json().catch(() => ({}));
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const { toMemberId, reason, expiresAt } = parsed.data;

  const toMember = await prisma.organizationMember.findFirst({
    where: { id: toMemberId, organizationId: ctx.organizationId },
    include: { user: { select: { id: true, name: true } } },
  });
  if (!toMember) return NextResponse.json({ error: "Member not found" }, { status: 404 });

  const delegation = await prisma.proposalDelegation.create({
    data: {
      proposalId: id,
      fromMemberId: ctx.memberId,
      toMemberId,
      reason: reason ?? null,
      expiresAt: expiresAt ? new Date(expiresAt) : null,
    },
  });

  await writeAudit({
    organizationId: ctx.organizationId,
    actorId: ctx.userId,
    action: "proposal.delegated",
    resourceType: "Proposal",
    resourceId: id,
    diff: { toMemberId, reason },
  });

  void sendNotification({
    organizationId: ctx.organizationId,
    recipientId: toMember.user.id,
    senderId: ctx.userId,
    type: "proposal.delegated",
    title: "Proposal review delegated to you",
    body: proposal.title,
    link: `/proposals/${id}`,
  });

  return NextResponse.json(delegation, { status: 201 });
}

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;

  const { id } = await params;
  const proposal = await prisma.proposal.findFirst({
    where: { id, organizationId: ctx.organizationId },
    select: { id: true },
  });
  if (!proposal) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const delegations = await prisma.proposalDelegation.findMany({
    where: { proposalId: id },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json(delegations);
}

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";
import { requirePermission, PERMISSIONS } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db/client";
import { isCurrentReviewer } from "@/lib/proposals/routing";
import { writeAudit } from "@/lib/db/audit";
import { sendNotification } from "@/lib/db/notify";

const createSchema = z.object({
  action: z.enum(["APPROVE", "REJECT", "REQUEST_CHANGES", "ACKNOWLEDGE"]),
  comment: z.string().optional(),
});

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;
  const { id } = await params;

  const proposal = await prisma.proposal.findFirst({ where: { id, organizationId: ctx.organizationId } });
  if (!proposal) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const reviews = await prisma.proposalReview.findMany({
    where: { proposalId: id },
    include: { reviewer: { select: { id: true, name: true, email: true } } },
    orderBy: { createdAt: "asc" },
  });

  return NextResponse.json({ reviews });
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;
  const { id } = await params;

  const proposal = await prisma.proposal.findFirst({ where: { id, organizationId: ctx.organizationId } });
  if (!proposal) return NextResponse.json({ error: "Not found" }, { status: 404 });

  // Enforce one review per user per proposal
  const existing = await prisma.proposalReview.findFirst({
    where: { proposalId: id, reviewerId: ctx.userId },
  });
  if (existing) return NextResponse.json({ error: "Already reviewed" }, { status: 409 });

  const body = await req.json().catch(() => null);
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid input" }, { status: 400 });

  const isApprovalAction = parsed.data.action === "APPROVE" || parsed.data.action === "REJECT";
  const denied = requirePermission(
    ctx,
    isApprovalAction ? PERMISSIONS.PROPOSALS_APPROVE : PERMISSIONS.PROPOSALS_REVIEW,
  );
  if (denied) return denied;

  // Enforce hierarchical routing — the reviewer must be at the current level
  if (!isCurrentReviewer(proposal.routeJson, proposal.currentLevel, ctx.memberId)) {
    return NextResponse.json(
      { error: "You are not the designated reviewer at this routing level" },
      { status: 403 },
    );
  }

  const review = await prisma.proposalReview.create({
    data: {
      proposalId: id,
      reviewerId: ctx.userId,
      level: proposal.currentLevel,
      action: parsed.data.action,
      comment: parsed.data.comment,
    },
  });

  // Determine next proposal status based on the action taken
  let nextStatus = proposal.status;
  let nextLevel = proposal.currentLevel;

  if (parsed.data.action === "APPROVE") {
    const route = proposal.routeJson as Array<{ level: number }> | null;
    const hasNextLevel = route && route.some((r) => r.level === proposal.currentLevel + 1);
    if (hasNextLevel) {
      nextLevel = proposal.currentLevel + 1;
      nextStatus = "IN_REVIEW";
    } else {
      nextStatus = "APPROVED";
    }
  } else if (parsed.data.action === "REJECT") {
    nextStatus = "REJECTED";
  } else if (parsed.data.action === "REQUEST_CHANGES") {
    nextStatus = "CLARIFICATION_NEEDED";
  } else if (proposal.status === "SUBMITTED") {
    nextStatus = "IN_REVIEW";
  }

  await prisma.proposal.update({
    where: { id },
    data: { status: nextStatus, currentLevel: nextLevel },
  });

  await writeAudit({
    organizationId: ctx.organizationId,
    actorId: ctx.userId,
    action: `proposal.${parsed.data.action.toLowerCase()}`,
    resourceType: "Proposal",
    resourceId: id,
    diff: { level: proposal.currentLevel, action: parsed.data.action, nextStatus },
  });

  // Notify proposal submitter of review outcome
  const actionMessages: Record<string, string> = {
    APPROVE: "Your proposal was approved",
    REJECT: "Your proposal was rejected",
    REQUEST_CHANGES: "Changes were requested on your proposal",
    ACKNOWLEDGE: "Your proposal was acknowledged",
  };
  void sendNotification({
    organizationId: ctx.organizationId,
    recipientId: proposal.submittedById,
    senderId: ctx.userId,
    type: `proposal.${parsed.data.action.toLowerCase()}`,
    title: actionMessages[parsed.data.action] ?? "Your proposal was reviewed",
    body: proposal.title,
    link: `/proposals/${id}`,
  });

  return NextResponse.json({ review }, { status: 201 });
}

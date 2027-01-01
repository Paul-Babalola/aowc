import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";
import { PERMISSIONS, hasPermission } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db/client";
import { writeAudit } from "@/lib/db/audit";
import { fireEventTriggers } from "@/lib/workflows/event-trigger";

const patchSchema = z.object({
  status: z.enum(["DRAFT", "SUBMITTED", "IN_REVIEW", "CLARIFICATION_NEEDED", "APPROVED", "REJECTED", "WITHDRAWN", "IMPLEMENTED"]).optional(),
  title: z.string().min(1).optional(),
  description: z.string().min(1).optional(),
});

const ALLOWED_TRANSITIONS: Record<string, string[]> = {
  DRAFT:                ["SUBMITTED"],
  SUBMITTED:            ["IN_REVIEW", "WITHDRAWN"],
  IN_REVIEW:            ["APPROVED", "REJECTED", "WITHDRAWN", "CLARIFICATION_NEEDED"],
  CLARIFICATION_NEEDED: ["SUBMITTED", "WITHDRAWN"],
  APPROVED:             ["IMPLEMENTED"],
  REJECTED:             [],
  WITHDRAWN:            [],
  IMPLEMENTED:          [],
};

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;
  const { id } = await params;

  const proposal = await prisma.proposal.findFirst({
    where: { id, organizationId: ctx.organizationId },
    include: {
      submittedBy: { select: { id: true, name: true, email: true } },
      reviews: {
        include: { reviewer: { select: { id: true, name: true, email: true } } },
        orderBy: { createdAt: "asc" },
      },
    },
  });

  if (!proposal) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ proposal });
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;
  const { id } = await params;

  const proposal = await prisma.proposal.findFirst({
    where: { id, organizationId: ctx.organizationId },
    select: { id: true, title: true, status: true, submittedById: true },
  });
  if (!proposal) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await req.json().catch(() => null);
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid input" }, { status: 400 });

  const isSubmitter = proposal.submittedById === ctx.userId;
  const canApprove = hasPermission(ctx, PERMISSIONS.PROPOSALS_APPROVE);

  if (parsed.data.status && parsed.data.status !== proposal.status) {
    const allowed = ALLOWED_TRANSITIONS[proposal.status] ?? [];
    if (!allowed.includes(parsed.data.status)) {
      return NextResponse.json({ error: `Invalid status transition: ${proposal.status} → ${parsed.data.status}` }, { status: 400 });
    }
    // Submitter-only transitions: DRAFT→SUBMITTED and any→WITHDRAWN (own proposal only)
    const submitterTransitions = ["SUBMITTED", "WITHDRAWN"];
    if (submitterTransitions.includes(parsed.data.status)) {
      if (!isSubmitter) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    } else {
      if (!canApprove) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
  }

  // Non-status edits (title, description) are only allowed by the submitter on their own draft
  if (!parsed.data.status) {
    if (!isSubmitter) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    if (proposal.status !== "DRAFT" && proposal.status !== "CLARIFICATION_NEEDED") {
      return NextResponse.json({ error: "Proposal can only be edited in DRAFT or CLARIFICATION_NEEDED status" }, { status: 400 });
    }
  }

  const updated = await prisma.proposal.update({ where: { id }, data: parsed.data });

  await writeAudit({ organizationId: ctx.organizationId, actorId: ctx.userId, action: "proposal.updated", resourceType: "Proposal", resourceId: id, diff: parsed.data });

  if (parsed.data.status === "APPROVED" && proposal.status !== "APPROVED") {
    void fireEventTriggers("proposal.approved", {
      organizationId: ctx.organizationId,
      triggeredBy: ctx.userId,
      proposalId: id,
    });
  }

  return NextResponse.json({ proposal: updated });
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;
  const { id } = await params;

  const proposal = await prisma.proposal.findFirst({
    where: { id, organizationId: ctx.organizationId },
    select: { id: true, title: true, status: true, submittedById: true },
  });
  if (!proposal) return NextResponse.json({ error: "Not found" }, { status: 404 });

  // Only the submitter can delete, and only while still in DRAFT
  if (proposal.submittedById !== ctx.userId || proposal.status !== "DRAFT") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  await prisma.proposal.delete({ where: { id } });

  await writeAudit({ organizationId: ctx.organizationId, actorId: ctx.userId, action: "proposal.deleted", resourceType: "Proposal", resourceId: id, diff: { title: proposal.title } });

  return NextResponse.json({ ok: true });
}

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";
import { prisma } from "@/lib/db/client";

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

  const review = await prisma.proposalReview.create({
    data: {
      proposalId: id,
      reviewerId: ctx.userId,
      level: proposal.currentLevel,
      action: parsed.data.action,
      comment: parsed.data.comment,
    },
  });

  // Auto-advance status to IN_REVIEW if first review
  if (proposal.status === "SUBMITTED") {
    await prisma.proposal.update({ where: { id }, data: { status: "IN_REVIEW" } });
  }

  return NextResponse.json({ review }, { status: 201 });
}

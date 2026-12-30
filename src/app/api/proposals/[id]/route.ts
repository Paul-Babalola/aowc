import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";
import { prisma } from "@/lib/db/client";

const patchSchema = z.object({
  status: z.enum(["DRAFT", "SUBMITTED", "IN_REVIEW", "CLARIFICATION_NEEDED", "APPROVED", "REJECTED", "WITHDRAWN", "IMPLEMENTED"]).optional(),
  title: z.string().min(1).optional(),
  description: z.string().min(1).optional(),
});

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

  const proposal = await prisma.proposal.findFirst({ where: { id, organizationId: ctx.organizationId } });
  if (!proposal) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await req.json().catch(() => null);
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid input" }, { status: 400 });

  const updated = await prisma.proposal.update({ where: { id }, data: parsed.data });
  return NextResponse.json({ proposal: updated });
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;
  const { id } = await params;

  const proposal = await prisma.proposal.findFirst({ where: { id, organizationId: ctx.organizationId } });
  if (!proposal) return NextResponse.json({ error: "Not found" }, { status: 404 });

  await prisma.proposal.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}

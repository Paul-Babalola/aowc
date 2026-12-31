import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";
import { prisma } from "@/lib/db/client";

const attachSchema = z.object({
  name: z.string().min(1),
  url: z.string().url(),
  mimeType: z.string().optional(),
});

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;
  const { id } = await params;

  const proposal = await prisma.proposal.findFirst({
    where: { id, organizationId: ctx.organizationId },
  });
  if (!proposal) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const docs = await prisma.proposalDocument.findMany({
    where: { proposalId: id },
    orderBy: { uploadedAt: "desc" },
  });
  return NextResponse.json(docs);
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;
  const { id } = await params;

  const proposal = await prisma.proposal.findFirst({
    where: { id, organizationId: ctx.organizationId },
  });
  if (!proposal) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await req.json().catch(() => ({}));
  const parsed = attachSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const doc = await prisma.proposalDocument.create({
    data: {
      proposalId: id,
      uploadedById: ctx.userId,
      ...parsed.data,
    },
  });
  return NextResponse.json(doc, { status: 201 });
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;
  const { id } = await params;
  const { searchParams } = new URL(req.url);
  const docId = searchParams.get("docId");
  if (!docId) return NextResponse.json({ error: "docId required" }, { status: 400 });

  const doc = await prisma.proposalDocument.findFirst({
    where: { id: docId, proposalId: id },
    include: { proposal: { select: { organizationId: true } } },
  });
  if (!doc || doc.proposal.organizationId !== ctx.organizationId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const isAdmin = ctx.permissions.includes("*") || ctx.permissions.includes("MANAGE_MEMBERS");
  if (doc.uploadedById !== ctx.userId && !isAdmin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  await prisma.proposalDocument.delete({ where: { id: docId } });
  return NextResponse.json({ ok: true });
}

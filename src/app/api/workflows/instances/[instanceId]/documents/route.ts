import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";
import { prisma } from "@/lib/db/client";

const attachSchema = z.object({
  name: z.string().min(1),
  url: z.string().url(),
  note: z.string().optional(),
});

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ instanceId: string }> },
) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;
  const { instanceId } = await params;

  const instance = await prisma.workflowInstance.findFirst({
    where: { id: instanceId },
    include: { definition: { select: { organizationId: true } } },
  });
  if (!instance || instance.definition.organizationId !== ctx.organizationId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const docs = await prisma.knowledgeItem.findMany({
    where: {
      organizationId: ctx.organizationId,
      sourceType: "DOCUMENT",
      sourceRef: instanceId,
    },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json(docs);
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ instanceId: string }> },
) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;
  const { instanceId } = await params;

  const instance = await prisma.workflowInstance.findFirst({
    where: { id: instanceId },
    include: { definition: { select: { organizationId: true } } },
  });
  if (!instance || instance.definition.organizationId !== ctx.organizationId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const body = await req.json().catch(() => ({}));
  const parsed = attachSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const doc = await prisma.knowledgeItem.create({
    data: {
      organizationId: ctx.organizationId,
      title: parsed.data.name,
      content: parsed.data.url,
      sourceType: "DOCUMENT",
      sourceRef: instanceId,
      classification: "OFFICIAL",
      createdById: ctx.userId,
      tags: [],
    },
  });
  return NextResponse.json(doc, { status: 201 });
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ instanceId: string }> },
) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;
  const { instanceId } = await params;
  const { searchParams } = new URL(req.url);
  const itemId = searchParams.get("itemId");
  if (!itemId) return NextResponse.json({ error: "itemId required" }, { status: 400 });

  const item = await prisma.knowledgeItem.findFirst({
    where: { id: itemId, organizationId: ctx.organizationId, sourceRef: instanceId },
  });
  if (!item) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const isAdmin = ctx.permissions.includes("*") || ctx.permissions.includes("MANAGE_MEMBERS");
  if (item.createdById !== ctx.userId && !isAdmin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  await prisma.knowledgeItem.delete({ where: { id: itemId } });
  return NextResponse.json({ ok: true });
}

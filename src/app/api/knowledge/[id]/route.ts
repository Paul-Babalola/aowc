import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";
import { prisma } from "@/lib/db/client";

interface Params { params: Promise<{ id: string }> }

const updateSchema = z.object({
  title: z.string().min(1).max(500).optional(),
  content: z.string().min(1).optional(),
  tags: z.array(z.string()).optional(),
  classification: z.enum(["OFFICIAL", "OBSERVED", "SUGGESTED", "OUTDATED", "DISPUTED"]).optional(),
  sourceType: z.enum(["CONFIGURATION", "DOCUMENT", "ACTIVITY", "MANUAL"]).optional(),
  sourceRef: z.string().nullable().optional(),
});

export async function GET(_req: NextRequest, { params }: Params) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;

  const { id } = await params;
  const item = await prisma.knowledgeItem.findFirst({
    where: { id, organizationId: ctx.organizationId },
  });
  if (!item) return NextResponse.json({ error: "Not found" }, { status: 404 });

  return NextResponse.json(item);
}

export async function PATCH(req: NextRequest, { params }: Params) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;

  const { id } = await params;
  const item = await prisma.knowledgeItem.findFirst({
    where: { id, organizationId: ctx.organizationId },
  });
  if (!item) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await req.json().catch(() => null);
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid input" }, { status: 400 });

  const updated = await prisma.knowledgeItem.update({
    where: { id },
    data: parsed.data,
  });

  return NextResponse.json(updated);
}

export async function DELETE(_req: NextRequest, { params }: Params) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;

  const { id } = await params;
  const item = await prisma.knowledgeItem.findFirst({
    where: { id, organizationId: ctx.organizationId },
  });
  if (!item) return NextResponse.json({ error: "Not found" }, { status: 404 });

  await prisma.knowledgeItem.delete({ where: { id } });

  return new NextResponse(null, { status: 204 });
}

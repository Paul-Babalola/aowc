import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";
import { prisma } from "@/lib/db/client";

type Params = { params: Promise<{ id: string; docId: string }> };

export async function GET(_req: NextRequest, { params }: Params) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;
  const { id: projectId, docId } = await params;

  const doc = await prisma.projectDocument.findFirst({
    where: { id: docId, projectId, project: { organizationId: ctx.organizationId } },
    include: { versions: { orderBy: { version: "desc" } } },
  });
  if (!doc) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(doc);
}

const patchSchema = z.object({
  name: z.string().min(1).optional(),
  reviewNote: z.string().optional().nullable(),
});

export async function PATCH(req: NextRequest, { params }: Params) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;
  const { id: projectId, docId } = await params;

  const doc = await prisma.projectDocument.findFirst({
    where: { id: docId, projectId, project: { organizationId: ctx.organizationId } },
  });
  if (!doc) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await req.json().catch(() => ({}));
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const updated = await prisma.projectDocument.update({
    where: { id: docId },
    data: parsed.data,
  });
  return NextResponse.json(updated);
}

export async function DELETE(_req: NextRequest, { params }: Params) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;
  const { id: projectId, docId } = await params;

  const doc = await prisma.projectDocument.findFirst({
    where: { id: docId, projectId, project: { organizationId: ctx.organizationId } },
  });
  if (!doc) return NextResponse.json({ error: "Not found" }, { status: 404 });

  await prisma.projectDocument.delete({ where: { id: docId } });
  return NextResponse.json({ ok: true });
}

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";
import { requirePermission, PERMISSIONS } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db/client";
import { writeAudit } from "@/lib/db/audit";
import { checkSensitiveAccess } from "@/lib/auth/access-grants";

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

  const allowed = await checkSensitiveAccess(ctx.organizationId, ctx.userId, "knowledge", id);
  if (!allowed) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  return NextResponse.json(item);
}

export async function PATCH(req: NextRequest, { params }: Params) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;
  const denied = requirePermission(ctx, PERMISSIONS.KNOWLEDGE_MANAGE);
  if (denied) return denied;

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

  await writeAudit({ organizationId: ctx.organizationId, actorId: ctx.userId, action: "knowledge.updated", resourceType: "KnowledgeItem", resourceId: id, diff: parsed.data });

  return NextResponse.json(updated);
}

export async function DELETE(_req: NextRequest, { params }: Params) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;
  const denied = requirePermission(ctx, PERMISSIONS.KNOWLEDGE_MANAGE);
  if (denied) return denied;

  const { id } = await params;
  const item = await prisma.knowledgeItem.findFirst({
    where: { id, organizationId: ctx.organizationId },
  });
  if (!item) return NextResponse.json({ error: "Not found" }, { status: 404 });

  await prisma.knowledgeItem.delete({ where: { id } });

  await writeAudit({ organizationId: ctx.organizationId, actorId: ctx.userId, action: "knowledge.deleted", resourceType: "KnowledgeItem", resourceId: id });

  return new NextResponse(null, { status: 204 });
}

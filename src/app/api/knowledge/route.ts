import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";
import { requirePermission, PERMISSIONS } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db/client";
import { writeAudit } from "@/lib/db/audit";

const createSchema = z.object({
  title: z.string().min(1).max(500),
  content: z.string().min(1),
  tags: z.array(z.string()).default([]),
  classification: z.enum(["OFFICIAL", "OBSERVED", "SUGGESTED", "OUTDATED", "DISPUTED"]).default("OBSERVED"),
  sourceType: z.enum(["CONFIGURATION", "DOCUMENT", "ACTIVITY", "MANUAL"]).default("MANUAL"),
  projectId: z.string().nullable().optional(),
  sourceRef: z.string().nullable().optional(),
});

export async function GET(req: NextRequest) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;

  const { searchParams } = new URL(req.url);
  const q = searchParams.get("q") ?? undefined;
  const classification = searchParams.get("classification") ?? undefined;

  const limit = Math.min(parseInt(searchParams.get("limit") ?? "100"), 500);

  const items = await prisma.knowledgeItem.findMany({
    where: {
      organizationId: ctx.organizationId,
      ...(classification ? { classification: classification as never } : {}),
      ...(q ? {
        OR: [
          { title: { contains: q, mode: "insensitive" } },
          { tags: { has: q } },
        ],
      } : {}),
    },
    orderBy: { updatedAt: "desc" },
    take: limit,
  });

  return NextResponse.json(items);
}

export async function POST(req: NextRequest) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;
  const denied = requirePermission(ctx, PERMISSIONS.KNOWLEDGE_MANAGE);
  if (denied) return denied;

  const body = await req.json().catch(() => null);
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid input", details: parsed.error.flatten() }, { status: 400 });

  const { title, content, tags, classification, sourceType, projectId: _, sourceRef } = parsed.data;

  const item = await prisma.knowledgeItem.create({
    data: {
      organizationId: ctx.organizationId,
      title,
      content,
      tags,
      classification,
      sourceType,
      sourceRef: sourceRef ?? null,
      createdById: ctx.userId,
    },
  });

  await writeAudit({ organizationId: ctx.organizationId, actorId: ctx.userId, action: "knowledge.created", resourceType: "KnowledgeItem", resourceId: item.id, diff: { title: item.title } });

  return NextResponse.json(item, { status: 201 });
}

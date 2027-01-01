import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";
import { requirePermission, PERMISSIONS } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db/client";
import { writeAudit } from "@/lib/db/audit";
import { extractText } from "@/lib/knowledge/extract";

const uploadSchema = z.object({
  fileUrl: z.string().url(),
  fileKey: z.string().min(1),
  mimeType: z.string().min(1),
  extractedText: z.string().optional(),
});

type Params = Promise<{ id: string }>;

export async function POST(req: NextRequest, { params }: { params: Params }) {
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
  const parsed = uploadSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const { fileUrl, fileKey, mimeType, extractedText: clientText } = parsed.data;

  // Try inline extraction for text/* and application/json; use client-supplied text as fallback
  let extractedText: string | null = clientText ?? null;
  if (!extractedText && item.content) {
    extractedText = extractText(item.content, mimeType);
  }

  const newVersion = (item.version ?? 1) + 1;

  // Save version snapshot before overwriting
  await prisma.knowledgeVersion.create({
    data: {
      knowledgeItemId: id,
      version: item.version ?? 1,
      fileUrl: item.fileUrl ?? null,
      content: item.content ?? "",
      changedById: ctx.userId,
    },
  });

  const updated = await prisma.knowledgeItem.update({
    where: { id },
    data: {
      fileUrl,
      fileKey,
      mimeType,
      extractedText,
      indexedAt: extractedText ? new Date() : null,
      version: newVersion,
    },
  });

  await writeAudit({
    organizationId: ctx.organizationId,
    actorId: ctx.userId,
    action: "knowledge.file_uploaded",
    resourceType: "KnowledgeItem",
    resourceId: id,
    diff: { fileKey, mimeType, version: newVersion },
  });

  return NextResponse.json(updated);
}

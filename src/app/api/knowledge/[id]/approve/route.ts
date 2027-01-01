import { NextRequest, NextResponse } from "next/server";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";
import { requirePermission, PERMISSIONS } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db/client";
import { writeAudit } from "@/lib/db/audit";
import { createNotification } from "@/lib/notifications/send";

type Params = Promise<{ id: string }>;

/** Transitions a knowledge item to OFFICIAL. Only SUGGESTED/OBSERVED items can be approved. */
export async function POST(_req: NextRequest, { params }: { params: Params }) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;
  const denied = requirePermission(ctx, PERMISSIONS.KNOWLEDGE_MANAGE);
  if (denied) return denied;

  const { id } = await params;
  const item = await prisma.knowledgeItem.findFirst({
    where: { id, organizationId: ctx.organizationId },
  });
  if (!item) return NextResponse.json({ error: "Not found" }, { status: 404 });

  if (!["SUGGESTED", "OBSERVED"].includes(item.classification)) {
    return NextResponse.json(
      { error: `Cannot approve a knowledge item with classification ${item.classification}` },
      { status: 409 },
    );
  }

  const updated = await prisma.knowledgeItem.update({
    where: { id },
    data: {
      classification: "OFFICIAL",
      approvedById: ctx.userId,
      lastReviewedById: ctx.userId,
      lastReviewedAt: new Date(),
    },
  });

  await writeAudit({
    organizationId: ctx.organizationId,
    actorId: ctx.userId,
    action: "knowledge.approved",
    resourceType: "KnowledgeItem",
    resourceId: id,
    diff: { classification: "OFFICIAL", approvedById: ctx.userId },
  });

  // Notify submitter if they differ from the approver
  if (item.createdById && item.createdById !== ctx.userId) {
    await createNotification({
      organizationId: ctx.organizationId,
      recipientId: item.createdById,
      senderId: ctx.userId,
      type: "knowledge.approved",
      title: "Knowledge item approved",
      body: `"${item.title}" has been marked as OFFICIAL.`,
      link: `/knowledge/${id}`,
    });
  }

  return NextResponse.json(updated);
}

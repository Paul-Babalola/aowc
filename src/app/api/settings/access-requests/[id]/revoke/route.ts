import { NextRequest, NextResponse } from "next/server";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";
import { prisma } from "@/lib/db/client";
import { sendNotification } from "@/lib/db/notify";

export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;

  const canManage =
    ctx.permissions.includes("*") || ctx.permissions.includes("MANAGE_MEMBERS");
  if (!canManage) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;

  const request = await prisma.accessRequest.findFirst({
    where: { id, organizationId: ctx.organizationId },
  });

  if (!request) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  if (request.status !== "APPROVED") {
    return NextResponse.json(
      { error: "Only APPROVED requests can be revoked" },
      { status: 400 },
    );
  }

  const now = new Date();

  const updated = await prisma.accessRequest.update({
    where: { id },
    data: { status: "REVOKED", revokedAt: now },
  });

  await prisma.auditLog.create({
    data: {
      organizationId: ctx.organizationId,
      actorId: ctx.userId,
      action: "access_revoked",
      resourceType: request.resourceType,
      resourceId: request.resourceId,
      reason: "Manually revoked by administrator",
    },
  });

  void sendNotification({
    organizationId: ctx.organizationId,
    recipientId: request.requesterId,
    senderId: ctx.userId,
    type: "access_revoked",
    title: "Sensitive data access revoked",
    body: `Your access to ${request.resourceType} has been revoked by an administrator.`,
  });

  return NextResponse.json(updated);
}

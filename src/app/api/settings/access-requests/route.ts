import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/client";
import { getSession } from "@/lib/auth/session";
import { isSensitiveResource } from "@/lib/auth/access-grants";
import { createNotification } from "@/lib/notifications/send";

const createSchema = z.object({
  resourceType: z.string().min(1),
  resourceId: z.string().min(1),
  reason: z.string().min(1).max(1000),
  duration: z.number().int().positive().optional(),
});

export async function GET(req: NextRequest) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const member = await prisma.organizationMember.findFirst({
    where: { userId: user.id, status: "ACTIVE" },
    select: { organizationId: true },
  });
  if (!member) return NextResponse.json({ error: "No organization" }, { status: 403 });

  const { searchParams } = new URL(req.url);
  const status = searchParams.get("status") ?? undefined;

  const requests = await prisma.accessRequest.findMany({
    where: {
      organizationId: member.organizationId,
      ...(status ? { status: status as "PENDING" | "APPROVED" | "REJECTED" | "EXPIRED" | "REVOKED" } : {}),
    },
    include: {
      requester: { select: { id: true, name: true, email: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  return NextResponse.json(requests);
}

export async function POST(req: NextRequest) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const member = await prisma.organizationMember.findFirst({
    where: { userId: user.id, status: "ACTIVE" },
    select: { organizationId: true, id: true },
  });
  if (!member) return NextResponse.json({ error: "No organization" }, { status: 403 });

  const body = await req.json().catch(() => null);
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const { resourceType, resourceId, reason, duration } = parsed.data;
  const { organizationId } = member;

  // Block duplicate pending/active requests
  const existing = await prisma.accessRequest.findFirst({
    where: { organizationId, requesterId: user.id, resourceType, resourceId, status: { in: ["PENDING", "APPROVED"] } },
    select: { id: true },
  });
  if (existing) return NextResponse.json({ error: "A request already exists for this resource" }, { status: 409 });

  const request = await prisma.accessRequest.create({
    data: { organizationId, requesterId: user.id, resourceType, resourceId, reason, duration },
  });

  // Route notification: prefer SensitiveRecord.ownerId; fall back to any org admin
  const { sensitive, ownerId } = await isSensitiveResource(organizationId, resourceType, resourceId);
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "https://aowp-eight.vercel.app";

  if (sensitive && ownerId) {
    const ownerMember = await prisma.organizationMember.findFirst({
      where: { id: ownerId, organizationId, status: "ACTIVE" },
      select: { userId: true },
    });
    if (ownerMember) {
      await createNotification({
        organizationId,
        recipientId: ownerMember.userId,
        senderId: user.id,
        type: "access_request.pending",
        title: "Access request pending your approval",
        body: `A request has been submitted for a resource you own: ${reason}`,
        link: `${appUrl}/settings/access-requests`,
      }).catch(() => {});
    }
  } else {
    // Notify org admins
    const admins = await prisma.organizationMember.findMany({
      where: { organizationId, status: "ACTIVE", role: { name: "Admin" } },
      select: { userId: true },
    });
    for (const admin of admins) {
      await createNotification({
        organizationId,
        recipientId: admin.userId,
        senderId: user.id,
        type: "access_request.pending",
        title: "New access request",
        body: reason,
        link: `${appUrl}/settings/access-requests`,
      }).catch(() => {});
    }
  }

  return NextResponse.json(request, { status: 201 });
}

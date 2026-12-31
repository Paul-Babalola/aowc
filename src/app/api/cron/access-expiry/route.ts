import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";
import { sendNotification } from "@/lib/db/notify";

export async function GET(req: Request) {
  const authHeader = req.headers.get("authorization");
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const now = new Date();

  const expired = await prisma.accessRequest.findMany({
    where: { status: "APPROVED", expiresAt: { lte: now } },
    include: { requester: true },
  });

  if (expired.length === 0) return NextResponse.json({ expired: 0 });

  for (const r of expired) {
    // Status change + audit log are atomic: a crash between them won't leave
    // an EXPIRED record without an audit entry (or vice versa).
    await prisma.$transaction([
      prisma.accessRequest.update({
        where: { id: r.id },
        data: { status: "EXPIRED", revokedAt: now },
      }),
      prisma.auditLog.create({
        data: {
          organizationId: r.organizationId,
          action: "access_expired",
          resourceType: r.resourceType,
          resourceId: r.resourceId,
          reason: "Access period elapsed",
        },
      }),
    ]);

    // Notification is non-critical — fire-and-forget outside the transaction
    void sendNotification({
      organizationId: r.organizationId,
      recipientId: r.requesterId,
      type: "access_expired",
      title: "Sensitive data access expired",
      body: `Your access to ${r.resourceType} has expired as scheduled.`,
    });
  }

  return NextResponse.json({ expired: expired.length });
}

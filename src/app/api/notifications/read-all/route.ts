import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";

export async function POST() {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;

  await prisma.notification.updateMany({
    where: {
      recipientId: ctx.userId,
      organizationId: ctx.organizationId,
      isRead: false,
    },
    data: { isRead: true },
  });

  return NextResponse.json({ ok: true });
}

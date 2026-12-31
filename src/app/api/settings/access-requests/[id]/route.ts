import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";
import { getSession } from "@/lib/auth/session";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const member = await prisma.organizationMember.findFirst({
    where: { userId: user.id, status: "ACTIVE" },
    select: { organizationId: true },
  });
  if (!member) return NextResponse.json({ error: "No organization" }, { status: 403 });

  const { id } = await params;
  const body = await req.json();
  const { status } = body as { status: "APPROVED" | "REJECTED" };

  if (!["APPROVED", "REJECTED"].includes(status)) {
    return NextResponse.json({ error: "Invalid status" }, { status: 400 });
  }

  const request = await prisma.accessRequest.findFirst({
    where: { id, organizationId: member.organizationId },
  });
  if (!request) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (request.status !== "PENDING") {
    return NextResponse.json({ error: "Request is not pending" }, { status: 409 });
  }

  const updated = await prisma.accessRequest.update({
    where: { id },
    data: {
      status,
      approvedById: user.id,
      grantedAt: status === "APPROVED" ? new Date() : null,
      expiresAt:
        status === "APPROVED" && request.duration
          ? new Date(Date.now() + request.duration * 24 * 60 * 60 * 1000)
          : null,
    },
  });

  return NextResponse.json(updated);
}

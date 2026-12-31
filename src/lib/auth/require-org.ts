import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";

export interface OrgContext {
  userId: string;
  organizationId: string;
  memberId: string;
  permissions: string[];
}

export async function requireOrg(): Promise<OrgContext | NextResponse> {
  const cookieStore = await cookies();
  const token = cookieStore.get("aowp_session")?.value;
  if (!token) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const session = await prisma.session.findUnique({
    where: { token },
  });

  if (!session || session.expiresAt < new Date()) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // fire-and-forget — update last activity without blocking the request
  void prisma.session.update({
    where: { token },
    data: { lastActiveAt: new Date() },
  }).catch(() => { /* non-critical */ });

  const orgSlug = cookieStore.get("aowp_org")?.value;

  const member = orgSlug
    ? await prisma.organizationMember.findFirst({
        where: {
          userId: session.userId,
          status: "ACTIVE",
          organization: { slug: orgSlug },
        },
        include: { role: true },
      })
    : await prisma.organizationMember.findFirst({
        where: { userId: session.userId, status: "ACTIVE" },
        include: { role: true },
      });

  if (!member) {
    return NextResponse.json({ error: "No organization membership" }, { status: 403 });
  }

  return {
    userId: session.userId,
    organizationId: member.organizationId,
    memberId: member.id,
    permissions: member.role.permissions as string[],
  };
}

export function isNextResponse(v: unknown): v is NextResponse {
  return v instanceof NextResponse;
}

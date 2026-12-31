import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { prisma } from "@/lib/db/client";

export async function GET() {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const memberships = await prisma.organizationMember.findMany({
    where: { userId: user.id, status: "ACTIVE" },
    include: {
      organization: { select: { id: true, name: true, slug: true, logoUrl: true } },
      role: { select: { name: true } },
    },
    orderBy: { joinedAt: "asc" },
    take: 100,
  });

  return NextResponse.json({
    orgs: memberships.map((m) => ({
      id: m.organization.id,
      name: m.organization.name,
      slug: m.organization.slug,
      logoUrl: m.organization.logoUrl,
      role: m.role.name,
      memberId: m.id,
    })),
  });
}

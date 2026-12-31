import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";

export async function GET(req: NextRequest) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;

  const { searchParams } = new URL(req.url);
  const q = searchParams.get("q");
  const departmentId = searchParams.get("departmentId");
  const roleId = searchParams.get("roleId");

  const limit = Math.min(parseInt(searchParams.get("limit") ?? "100"), 500);

  const members = await prisma.organizationMember.findMany({
    where: {
      organizationId: ctx.organizationId,
      ...(departmentId ? { departmentId } : {}),
      ...(roleId ? { roleId } : {}),
      ...(q
        ? {
            OR: [
              { user: { name: { contains: q, mode: "insensitive" } } },
              { user: { email: { contains: q, mode: "insensitive" } } },
            ],
          }
        : {}),
    },
    include: {
      user: { select: { id: true, name: true, email: true, avatarUrl: true } },
      role: { select: { id: true, name: true } },
      department: { select: { id: true, name: true } },
    },
    orderBy: { joinedAt: "desc" },
    take: limit,
  });

  return NextResponse.json(members);
}

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";
import { getSession } from "@/lib/auth/session";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ memberId: string }> },
) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { memberId } = await params;

  const member = await prisma.organizationMember.findUnique({
    where: { id: memberId },
    select: { userId: true },
  });
  if (!member) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const [ownedTasks, contributions] = await Promise.all([
    prisma.task.findMany({
      where: { ownerMemberId: memberId },
      include: { project: { select: { id: true, name: true } } },
      orderBy: { createdAt: "desc" },
      take: 30,
    }),
    prisma.taskContributor.findMany({
      where: { userId: member.userId },
      include: {
        task: {
          include: { project: { select: { id: true, name: true } } },
        },
      },
      orderBy: { addedAt: "desc" },
      take: 30,
    }),
  ]);

  return NextResponse.json({ ownedTasks, contributions });
}

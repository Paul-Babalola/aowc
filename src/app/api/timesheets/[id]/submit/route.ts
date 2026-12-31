import { NextResponse } from "next/server";
import { getSessionWithMember } from "@/lib/auth/session";
import { prisma } from "@/lib/db/client";

type Params = { params: Promise<{ id: string }> };

export async function POST(_req: Request, { params }: Params) {
  const { id } = await params;
  const session = await getSessionWithMember();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const timesheet = await prisma.timesheet.findFirst({
    where: { id, userId: session.user.id },
  });
  if (!timesheet) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (timesheet.status !== "DRAFT") return NextResponse.json({ error: "Already submitted" }, { status: 400 });

  const updated = await prisma.timesheet.update({
    where: { id },
    data: { status: "SUBMITTED", submittedAt: new Date() },
  });

  return NextResponse.json({ timesheet: updated });
}

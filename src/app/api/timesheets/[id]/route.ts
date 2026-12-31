import { NextResponse } from "next/server";
import { getSessionWithMember } from "@/lib/auth/session";
import { prisma } from "@/lib/db/client";

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Params) {
  const { id } = await params;
  const session = await getSessionWithMember();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const timesheet = await prisma.timesheet.findFirst({
    where: { id, userId: session.user.id },
    include: { entries: { orderBy: { date: "asc" } } },
  });
  if (!timesheet) return NextResponse.json({ error: "Not found" }, { status: 404 });

  return NextResponse.json({ timesheet });
}

export async function PATCH(req: Request, { params }: Params) {
  const { id } = await params;
  const session = await getSessionWithMember();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const timesheet = await prisma.timesheet.findFirst({
    where: { id, userId: session.user.id },
  });
  if (!timesheet) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (timesheet.status !== "DRAFT") return NextResponse.json({ error: "Cannot edit submitted timesheet" }, { status: 400 });

  const body = await req.json();
  const { entries } = body as {
    entries: { date: string; taskId?: string; projectId?: string; hours: number; description?: string }[];
  };

  await prisma.timesheetEntry.deleteMany({ where: { timesheetId: id } });
  if (entries?.length) {
    await prisma.timesheetEntry.createMany({
      data: entries.map((e) => ({
        timesheetId: id,
        date: new Date(e.date),
        taskId: e.taskId ?? null,
        projectId: e.projectId ?? null,
        hours: e.hours,
        description: e.description ?? null,
      })),
    });
  }

  const updated = await prisma.timesheet.findUnique({
    where: { id },
    include: { entries: { orderBy: { date: "asc" } } },
  });

  return NextResponse.json({ timesheet: updated });
}

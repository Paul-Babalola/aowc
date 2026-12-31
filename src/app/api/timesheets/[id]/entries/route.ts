import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth/session";
import { prisma } from "@/lib/db/client";

const schema = z.object({
  taskId: z.string().optional().nullable(),
  projectId: z.string().optional().nullable(),
  date: z.string().datetime({ offset: true }),
  hours: z.number().positive().max(24),
  description: z.string().optional().nullable(),
});

type Params = { params: Promise<{ id: string }> };

export async function POST(req: NextRequest, { params }: Params) {
  const { id } = await params;
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const timesheet = await prisma.timesheet.findFirst({
    where: { id, userId: user.id },
  });
  if (!timesheet) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (timesheet.status !== "DRAFT") {
    return NextResponse.json({ error: "Timesheet is not editable" }, { status: 400 });
  }

  const body = await req.json().catch(() => ({}));
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const entry = await prisma.timesheetEntry.create({
    data: {
      timesheetId: id,
      date: new Date(parsed.data.date),
      hours: parsed.data.hours,
      taskId: parsed.data.taskId ?? null,
      projectId: parsed.data.projectId ?? null,
      description: parsed.data.description ?? null,
    },
  });

  return NextResponse.json({ entry }, { status: 201 });
}

export async function GET(_req: NextRequest, { params }: Params) {
  const { id } = await params;
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const timesheet = await prisma.timesheet.findFirst({
    where: { id, userId: user.id },
  });
  if (!timesheet) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const entries = await prisma.timesheetEntry.findMany({
    where: { timesheetId: id },
    orderBy: { date: "asc" },
  });

  return NextResponse.json({ entries });
}

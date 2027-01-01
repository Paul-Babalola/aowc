import { NextResponse } from "next/server";
import { processDueReportSchedules } from "@/lib/scheduler/report-scheduler";
import { prisma } from "@/lib/db/client";
import { sendNotificationEmail } from "@/lib/email/send";

async function sendTimesheetReminders(): Promise<number> {
  // Find users who have a DRAFT timesheet from the previous week
  const lastMonday = new Date();
  lastMonday.setDate(lastMonday.getDate() - ((lastMonday.getDay() + 6) % 7) - 7);
  lastMonday.setHours(0, 0, 0, 0);

  const draftTimesheets = await prisma.timesheet.findMany({
    where: { status: "DRAFT", weekStart: { lte: lastMonday } },
  });

  const userIds = [...new Set(draftTimesheets.map((ts) => ts.userId))];
  const users = userIds.length > 0
    ? await prisma.user.findMany({ where: { id: { in: userIds } }, select: { id: true, email: true } })
    : [];
  const userEmailMap = Object.fromEntries(users.map((u) => [u.id, u.email]));

  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "https://aowp-eight.vercel.app";
  let sent = 0;
  for (const ts of draftTimesheets) {
    const email = userEmailMap[ts.userId];
    if (!email) continue;
    await sendNotificationEmail(
      email,
      "Timesheet reminder",
      `You have an unsubmitted timesheet from the week of ${new Date(ts.weekStart).toLocaleDateString("en-US", { month: "short", day: "numeric" })}. Please submit it for approval.`,
      `${appUrl}/timesheets/${ts.id}`,
    ).catch(() => {});
    sent++;
  }
  return sent;
}

export async function GET(req: Request) {
  const authHeader = req.headers.get("authorization");
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [reports, reminders] = await Promise.all([
    processDueReportSchedules(),
    sendTimesheetReminders(),
  ]);

  return NextResponse.json({ reports, timesheetReminders: reminders });
}

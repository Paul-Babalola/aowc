import { NextResponse } from "next/server";
import { processDueReportSchedules } from "@/lib/scheduler/report-scheduler";
import { prisma } from "@/lib/db/client";
import { sendNotificationEmail } from "@/lib/email/send";
import { createNotification } from "@/lib/notifications/send";

async function sendProposalOverdueReminders(): Promise<number> {
  const threshold = new Date(Date.now() - 48 * 60 * 60 * 1000);
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "https://aowp-eight.vercel.app";

  const stale = await prisma.proposal.findMany({
    where: { status: "IN_REVIEW", updatedAt: { lte: threshold } },
    select: {
      id: true,
      title: true,
      organizationId: true,
      currentLevel: true,
      routeJson: true,
    },
  });

  let sent = 0;
  for (const proposal of stale) {
    const route = proposal.routeJson as Array<{ level: number; memberId: string }> | null;
    if (!route?.length) continue;

    const entry = route.find((r) => r.level === proposal.currentLevel);
    if (!entry) continue;

    const reviewer = await prisma.organizationMember.findFirst({
      where: { id: entry.memberId, status: "ACTIVE" },
      select: { userId: true },
    });
    if (!reviewer) continue;

    await createNotification({
      organizationId: proposal.organizationId,
      recipientId: reviewer.userId,
      type: "proposal.review_overdue",
      title: "Proposal awaiting your review",
      body: `"${proposal.title}" has been waiting for review for more than 48 hours.`,
      link: `${appUrl}/proposals/${proposal.id}`,
    }).catch(() => {});
    sent++;
  }
  return sent;
}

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

  const [reports, reminders, overdueReminders] = await Promise.all([
    processDueReportSchedules(),
    sendTimesheetReminders(),
    sendProposalOverdueReminders(),
  ]);

  return NextResponse.json({ reports, timesheetReminders: reminders, proposalOverdueReminders: overdueReminders });
}

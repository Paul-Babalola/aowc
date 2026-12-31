import { prisma } from "@/lib/db/client";
import { sendScheduledReportEmail } from "@/lib/email/send";

export async function processDueReportSchedules(): Promise<{ sent: number; errors: number }> {
  const now = new Date();
  const dayOfWeek = now.getDay();
  const dayOfMonth = now.getDate();
  let sent = 0;
  let errors = 0;

  const configs = await prisma.reportConfig.findMany({
    include: { organization: { select: { name: true } } },
  });

  for (const config of configs) {
    const json = config.configJson as Record<string, unknown>;
    const schedule = json.schedule as string;
    if (!schedule || schedule === "NONE") continue;

    const isDue =
      schedule === "DAILY" ||
      (schedule === "WEEKLY" && dayOfWeek === 1) ||
      (schedule === "MONTHLY" && dayOfMonth === 1);

    if (!isDue) continue;

    try {
      // Build recipient list: use explicit recipients array from config if present,
      // otherwise fall back to the config creator only.
      const explicitRecipientIds = Array.isArray(json.recipients)
        ? (json.recipients as string[]).filter(Boolean)
        : [];

      const recipientMemberIds = explicitRecipientIds.length > 0
        ? explicitRecipientIds
        : [config.createdById];

      const members = await prisma.organizationMember.findMany({
        where: { id: { in: recipientMemberIds }, organizationId: config.organizationId },
        include: { user: { select: { email: true, name: true } } },
      });

      for (const member of members) {
        await sendScheduledReportEmail(
          member.user.email,
          member.user.name,
          config.name,
          schedule,
          `/reports/saved/${config.id}`,
        ).catch(() => {});
      }
      sent++;
    } catch (err) {
      errors++;
      console.error("[report-scheduler] failed to send report:", config.id, err);
    }
  }

  return { sent, errors };
}

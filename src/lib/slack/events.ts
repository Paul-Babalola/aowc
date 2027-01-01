import { prisma } from "@/lib/db/client";
import { sendSlackNotification } from "@/lib/notifications/slack";

interface SlackEvent {
  type: string;
  user?: string;
  reaction?: string;
  item?: { type: string; channel?: string; ts?: string };
  channel?: string;
  text?: string;
  ts?: string;
}

interface EventPayload {
  event: SlackEvent;
  team_id?: string;
}

/** Handle reaction_added: if ✅ on a tracked task message, mark task complete. */
async function handleReactionAdded(event: SlackEvent) {
  if (event.reaction !== "white_check_mark" && event.reaction !== "heavy_check_mark") return;
  const ts = event.item?.ts;
  const channel = event.item?.channel;
  if (!ts || !channel) return;

  // Look up task linked to this message timestamp
  const config = await prisma.integrationConfig.findFirst({
    where: {
      provider: "slack",
      config: { path: ["messageTs"], equals: ts },
    },
  });
  if (!config) return;

  const cfg = config.config as Record<string, string>;
  const taskId = cfg.taskId;
  if (!taskId) return;

  const task = await prisma.task.findUnique({ where: { id: taskId } });
  if (!task || task.completedAt) return;

  await prisma.task.update({
    where: { id: taskId },
    data: { completedAt: new Date() },
  });
}

/** Handle app_mention: respond with org status summary. */
async function handleAppMention(event: SlackEvent, orgSlug?: string) {
  const channel = event.channel;
  if (!channel) return;

  // Find org via Slack webhook config
  const org = orgSlug
    ? await prisma.organization.findFirst({ where: { slug: orgSlug } })
    : await prisma.organization.findFirst({ orderBy: { createdAt: "asc" } });
  if (!org?.slackWebhookUrl) return;

  const [projects, tasks, proposals] = await Promise.all([
    prisma.project.count({ where: { organizationId: org.id, status: "ACTIVE" } }),
    prisma.task.count({ where: { project: { organizationId: org.id }, completedAt: null } }),
    prisma.proposal.count({ where: { organizationId: org.id, status: { in: ["SUBMITTED", "IN_REVIEW"] } } }),
  ]);

  const text = `📊 *AOWP Status*\n• Active projects: ${projects}\n• Open tasks: ${tasks}\n• Pending proposals: ${proposals}`;
  await sendSlackNotification(org.slackWebhookUrl, text);
}

export async function handleSlackEvent(payload: EventPayload) {
  const { event } = payload;
  if (!event) return;

  switch (event.type) {
    case "reaction_added":
      await handleReactionAdded(event);
      break;
    case "app_mention":
      await handleAppMention(event);
      break;
  }
}

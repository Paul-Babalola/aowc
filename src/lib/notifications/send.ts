import { prisma } from "@/lib/db/client";
import { sendSlackNotification } from "./slack";
import { sendNotificationEmail } from "@/lib/email/send";

interface CreateNotificationInput {
  organizationId: string;
  recipientId: string;
  senderId?: string;
  type: string;
  title: string;
  body?: string;
  link?: string;
  channel?: "IN_APP" | "EMAIL" | "SLACK";
}

export async function createNotification(input: CreateNotificationInput) {
  const notification = await prisma.notification.create({
    data: {
      organizationId: input.organizationId,
      recipientId: input.recipientId,
      senderId: input.senderId,
      type: input.type,
      title: input.title,
      body: input.body,
      link: input.link,
      channel: input.channel ?? "IN_APP",
      sentAt: new Date(),
    },
  });

  // Send to Slack if org has a webhook configured
  const org = await prisma.organization.findUnique({
    where: { id: input.organizationId },
    select: { slackWebhookUrl: true },
  });

  if (org?.slackWebhookUrl) {
    const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
    const link = input.link ? (input.link.startsWith("http") ? input.link : `${appUrl}${input.link}`) : undefined;
    await sendSlackNotification(org.slackWebhookUrl, input.title, input.body, link).catch(() => {});
  }

  // Email notification
  const recipientUser = await prisma.user.findUnique({
    where: { id: input.recipientId },
    select: { email: true },
  });
  if (recipientUser?.email) {
    await sendNotificationEmail(recipientUser.email, input.title, input.body, input.link ?? null).catch(() => {});
  }

  return notification;
}

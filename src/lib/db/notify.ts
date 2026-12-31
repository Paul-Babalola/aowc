import { createNotification } from "@/lib/notifications/send";

interface NotifyParams {
  organizationId: string;
  recipientId: string;
  senderId?: string;
  type: string;
  title: string;
  body?: string;
  link?: string;
}

/** Fire-and-forget notification (in-app + Slack + email). Call with void to avoid blocking the response. */
export function sendNotification(params: NotifyParams): Promise<void> {
  if (params.recipientId === params.senderId) return Promise.resolve();
  return createNotification({
    organizationId: params.organizationId,
    recipientId: params.recipientId,
    senderId: params.senderId,
    type: params.type,
    title: params.title,
    body: params.body,
    link: params.link,
  })
    .then(() => undefined)
    .catch(() => undefined);
}

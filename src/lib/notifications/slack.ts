export async function sendSlackNotification(
  webhookUrl: string,
  title: string,
  body?: string | null,
  link?: string | null,
) {
  const text = [
    `*${title}*`,
    body,
    link ? `<${link}|View>` : null,
  ].filter(Boolean).join("\n");

  try {
    await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
    });
  } catch {
    // Non-fatal — Slack delivery is best-effort
  }
}

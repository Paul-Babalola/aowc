interface TeamsMessage {
  title: string;
  text: string;
  facts?: { name: string; value: string }[];
}

export async function sendTeamsNotification(
  webhookUrl: string,
  message: TeamsMessage,
): Promise<void> {
  const card = {
    "@type": "MessageCard",
    "@context": "http://schema.org/extensions",
    themeColor: "440066",
    summary: message.title,
    sections: [
      {
        activityTitle: message.title,
        activityText: message.text,
        facts: message.facts ?? [],
      },
    ],
  };

  await fetch(webhookUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(card),
  }).catch(() => null);
}

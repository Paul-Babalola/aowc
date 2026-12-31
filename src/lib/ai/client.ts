import Anthropic from "@anthropic-ai/sdk";

export const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

export const AI_ENABLED = !!(
  process.env.ANTHROPIC_API_KEY &&
  process.env.ANTHROPIC_API_KEY !== "" &&
  process.env.ANTHROPIC_API_KEY !== "your-key"
);

export async function askClaude(prompt: string, systemPrompt?: string): Promise<string> {
  if (!AI_ENABLED) throw new Error("AI not configured");
  const msg = await anthropic.messages.create({
    model: "claude-haiku-4-5-20251001",
    max_tokens: 1024,
    system:
      systemPrompt ??
      "You are a helpful assistant for an organizational workflow platform called AOWP. Be concise and practical.",
    messages: [{ role: "user", content: prompt }],
  });
  const content = msg.content[0];
  if (content.type !== "text") throw new Error("Unexpected response type");
  return content.text;
}

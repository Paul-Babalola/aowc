import Anthropic from "@anthropic-ai/sdk";

function getClient(): Anthropic | null {
  if (!process.env.ANTHROPIC_API_KEY) return null;
  return new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
}

export async function draftProjectStructure(
  name: string,
  description: string,
): Promise<{ milestones: string[]; tasks: string[] }> {
  const client = getClient();
  if (!client) return { milestones: [], tasks: [] };

  try {
    const msg = await client.messages.create({
      model: "claude-haiku-4-5-20251001",
      max_tokens: 512,
      messages: [
        {
          role: "user",
          content: `You are a project manager. Suggest 3 milestones and 5 tasks for this project as JSON. Reply ONLY with valid JSON in this exact format: {"milestones":["...","...","..."],"tasks":["...","...","...","...","..."]}\n\nProject: ${name}\nDescription: ${description}`,
        },
      ],
    });
    const text = msg.content[0].type === "text" ? msg.content[0].text : "";
    const json = text.match(/\{[\s\S]*\}/)?.[0];
    if (!json) return { milestones: [], tasks: [] };
    return JSON.parse(json) as { milestones: string[]; tasks: string[] };
  } catch {
    return { milestones: [], tasks: [] };
  }
}

export async function draftProposalBody(title: string, context: string): Promise<string> {
  const client = getClient();
  if (!client) return "";

  try {
    const msg = await client.messages.create({
      model: "claude-haiku-4-5-20251001",
      max_tokens: 1024,
      messages: [
        {
          role: "user",
          content: `Write a structured proposal body using these markdown headings: ## Problem, ## Proposed Solution, ## Expected Outcomes, ## Risks. Keep it concise.\n\nTitle: ${title}\nContext: ${context}`,
        },
      ],
    });
    return msg.content[0].type === "text" ? msg.content[0].text : "";
  } catch {
    return "";
  }
}

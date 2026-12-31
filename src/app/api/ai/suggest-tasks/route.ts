import { NextRequest, NextResponse } from "next/server";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";
import { askClaude, AI_ENABLED } from "@/lib/ai/client";

export async function POST(req: NextRequest) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;

  if (!AI_ENABLED) {
    return NextResponse.json({ error: "AI not configured" }, { status: 503 });
  }

  const body = await req.json().catch(() => null);
  if (!body?.projectName?.trim()) {
    return NextResponse.json({ error: "projectName required" }, { status: 400 });
  }

  const existing: string[] = Array.isArray(body.existingTasks) ? body.existingTasks.slice(0, 20) : [];
  const existingStr = existing.length > 0 ? `\nExisting tasks: ${existing.join(", ")}` : "";

  const prompt = `Given project "${(body.projectName as string).slice(0, 200)}"${existingStr}, suggest 5 additional tasks not already covered. Return ONLY valid JSON:
{"suggestions":["Task 1","Task 2","Task 3","Task 4","Task 5"]}`;

  try {
    const text = await askClaude(prompt, "You are a project management expert. Return only valid JSON, no markdown, no explanation.");
    const clean = text.replace(/^```json\s*/i, "").replace(/```\s*$/, "").trim();
    const parsed = JSON.parse(clean);
    return NextResponse.json(parsed);
  } catch {
    return NextResponse.json({ error: "AI response could not be parsed" }, { status: 500 });
  }
}

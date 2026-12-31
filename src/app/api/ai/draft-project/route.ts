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
  if (!body?.description?.trim()) {
    return NextResponse.json({ error: "description required" }, { status: 400 });
  }

  const prompt = `Given this project brief, suggest a project structure. Return ONLY valid JSON with this exact shape:
{"name":"Project Name","tasks":["Task 1","Task 2"],"milestones":["Milestone 1","Milestone 2"],"risks":["Risk 1","Risk 2"]}

Project brief: ${(body.description as string).slice(0, 1000)}`;

  try {
    const text = await askClaude(prompt, "You are a project management expert. Return only valid JSON, no markdown, no explanation.");
    const clean = text.replace(/^```json\s*/i, "").replace(/```\s*$/, "").trim();
    const parsed = JSON.parse(clean);
    return NextResponse.json(parsed);
  } catch {
    return NextResponse.json({ error: "AI response could not be parsed" }, { status: 500 });
  }
}

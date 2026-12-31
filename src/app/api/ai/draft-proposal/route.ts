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
  if (!body?.title?.trim()) {
    return NextResponse.json({ error: "title required" }, { status: 400 });
  }

  const prompt = `Draft a structured improvement proposal. Return ONLY valid JSON with this exact shape:
{"description":"...","rationale":"...","expectedImpact":"..."}

Title: ${(body.title as string).slice(0, 200)}
Context: ${((body.context as string) ?? "").slice(0, 800)}`;

  try {
    const text = await askClaude(
      prompt,
      "You are an organizational strategy expert. Return only valid JSON, no markdown, no explanation.",
    );
    const clean = text.replace(/^```json\s*/i, "").replace(/```\s*$/, "").trim();
    const parsed = JSON.parse(clean);
    return NextResponse.json(parsed);
  } catch {
    return NextResponse.json({ error: "AI response could not be parsed" }, { status: 500 });
  }
}

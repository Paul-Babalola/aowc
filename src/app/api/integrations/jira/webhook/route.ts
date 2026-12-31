import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { prisma } from "@/lib/db/client";
import { handleJiraWebhook } from "@/lib/integrations/jira";

export async function POST(req: NextRequest): Promise<NextResponse> {
  const token = req.headers.get("X-Jira-Token") ?? "";

  if (!token) {
    return NextResponse.json({ error: "Missing token" }, { status: 401 });
  }

  // Look up all active Jira integrations and find the one whose token matches
  // using timing-safe comparison to prevent token-length leakage
  const configs = await prisma.integrationConfig.findMany({
    where: { provider: "jira", isActive: true },
  });

  let matchedConfig: (typeof configs)[number] | null = null;
  for (const cfg of configs) {
    const storedToken = String((cfg.config as Record<string, unknown>).webhookSecret ?? "");
    if (!storedToken) continue;
    // Pad both to the same length before comparing
    const padLen = Math.max(token.length, storedToken.length, 32);
    const a = Buffer.from(token.padEnd(padLen, "\0"));
    const b = Buffer.from(storedToken.padEnd(padLen, "\0"));
    if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
      matchedConfig = cfg;
      break;
    }
  }

  if (!matchedConfig) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let payload: Record<string, unknown>;
  try {
    payload = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ ok: true });
  }

  const webhookEvent = String(payload.webhookEvent ?? "");
  void handleJiraWebhook(webhookEvent, payload, matchedConfig.organizationId);
  return NextResponse.json({ ok: true });
}

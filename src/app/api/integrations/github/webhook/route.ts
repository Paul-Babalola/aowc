import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { prisma } from "@/lib/db/client";
import { handleGitHubWebhook } from "@/lib/integrations/github";

function verifySignature(body: string, signature: string, secret: string): boolean {
  const expected = "sha256=" + crypto.createHmac("sha256", secret).update(body).digest("hex");
  try {
    return crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
  } catch {
    return false;
  }
}

export async function POST(req: NextRequest) {
  const event = req.headers.get("x-github-event") ?? "";
  const signature = req.headers.get("x-hub-signature-256") ?? "";

  const body = await req.text();

  // Find integration config by looking for github provider configs with a webhookId
  // We try to match by webhookSecret — iterate all active GitHub integrations
  const integrations = await prisma.integrationConfig.findMany({
    where: { provider: "github", isActive: true },
  });

  let organizationId: string | null = null;

  for (const integration of integrations) {
    const config = integration.config as Record<string, unknown>;
    const secret = String(config.webhookSecret ?? "");
    if (secret && verifySignature(body, signature, secret)) {
      organizationId = integration.organizationId;
      break;
    }
  }

  if (!organizationId) {
    // Check if any integration has no secret configured — reject rather than accept blindly
    const hasUnconfigured = integrations.some((i) => {
      const cfg = i.config as Record<string, unknown>;
      return !cfg.webhookSecret;
    });
    if (hasUnconfigured) {
      return NextResponse.json({ error: "Webhook secret not configured" }, { status: 400 });
    }
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  let payload: Record<string, unknown>;
  try {
    payload = JSON.parse(body);
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  // Fire-and-forget — always return 200
  void handleGitHubWebhook(event, payload, organizationId);

  return NextResponse.json({ ok: true });
}

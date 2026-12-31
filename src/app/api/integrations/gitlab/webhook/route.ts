import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";
import { handleGitLabWebhook } from "@/lib/integrations/gitlab";

export async function POST(req: NextRequest): Promise<NextResponse> {
  const event = req.headers.get("X-Gitlab-Event") ?? "";
  const token = req.headers.get("X-Gitlab-Token") ?? "";

  const config = await prisma.integrationConfig.findFirst({
    where: { provider: "gitlab", isActive: true },
  });

  if (!config) return NextResponse.json({ ok: true });

  const cfg = config.config as Record<string, unknown>;
  const storedToken = String(cfg.webhookToken ?? "");

  if (storedToken && token !== storedToken) {
    return NextResponse.json({ error: "Invalid token" }, { status: 401 });
  }

  let payload: Record<string, unknown>;
  try {
    payload = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ ok: true });
  }

  void handleGitLabWebhook(event, payload, config.organizationId);
  return NextResponse.json({ ok: true });
}

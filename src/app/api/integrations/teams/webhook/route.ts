import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";

export async function POST(req: NextRequest): Promise<NextResponse> {
  const token = req.headers.get("X-Teams-Token") ?? "";

  const config = await prisma.integrationConfig.findFirst({
    where: { provider: "teams", isActive: true },
  });

  if (!config) return NextResponse.json({ type: "message", text: "OK" });

  const cfg = config.config as Record<string, unknown>;
  const storedToken = String(cfg.webhookToken ?? "");

  if (storedToken && token !== storedToken) {
    return NextResponse.json({ error: "Invalid token" }, { status: 401 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ type: "message", text: "OK" });
  }

  // Handle Teams verification challenge (invoke)
  if (body.type === "invoke" && body.name === "adaptiveCard/action") {
    return NextResponse.json({ statusCode: 200, type: "application/vnd.microsoft.activity.message", value: "OK" });
  }

  // Log incoming Teams messages as knowledge items
  const text = String(body.text ?? "");
  if (text) {
    const ownerId = await prisma.organizationMember.findFirst({
      where: { organizationId: config.organizationId, status: "ACTIVE" },
      orderBy: { joinedAt: "asc" },
      select: { userId: true },
    });
    if (ownerId) {
      await prisma.knowledgeItem.create({
        data: {
          organizationId: config.organizationId,
          title: `[Teams] ${text.slice(0, 80)}`,
          content: text,
          classification: "OBSERVED",
          sourceType: "ACTIVITY",
          createdById: ownerId.userId,
          tags: ["teams"],
        },
      }).catch(() => null);
    }
  }

  return NextResponse.json({ type: "message", text: "OK" });
}

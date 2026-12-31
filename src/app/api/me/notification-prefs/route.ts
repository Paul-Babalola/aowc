import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth/session";
import { prisma } from "@/lib/db/client";

const EVENT_TYPES = [
  "task.assigned",
  "task.comment",
  "proposal.review",
  "workflow.step",
  "blocker",
  "mention",
] as const;

const updateSchema = z.object({
  eventType: z.enum(EVENT_TYPES),
  inApp: z.boolean().optional(),
  email: z.boolean().optional(),
  slack: z.boolean().optional(),
});

export async function GET() {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const prefs = await prisma.notificationPreference.findMany({ where: { userId: user.id } });

  const result = EVENT_TYPES.map((et) => {
    const existing = prefs.find((p) => p.eventType === et);
    return existing ?? { id: null, userId: user.id, eventType: et, inApp: true, email: true, slack: false };
  });

  return NextResponse.json(result);
}

export async function PATCH(req: NextRequest) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const { eventType, inApp, email, slack } = parsed.data;

  const pref = await prisma.notificationPreference.upsert({
    where: { userId_eventType: { userId: user.id, eventType } },
    create: {
      userId: user.id,
      eventType,
      inApp: inApp ?? true,
      email: email ?? true,
      slack: slack ?? false,
    },
    update: {
      ...(inApp !== undefined ? { inApp } : {}),
      ...(email !== undefined ? { email } : {}),
      ...(slack !== undefined ? { slack } : {}),
    },
  });

  return NextResponse.json(pref);
}

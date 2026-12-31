import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";
import { requirePermission, PERMISSIONS } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db/client";
import { writeAudit } from "@/lib/db/audit";

const patchSchema = z.object({
  webhookUrl: z.string().url().nullable(),
});

export async function GET(_req: NextRequest) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;

  const org = await prisma.organization.findUnique({
    where: { id: ctx.organizationId },
    select: { slackWebhookUrl: true },
  });

  const url = org?.slackWebhookUrl;
  return NextResponse.json({
    configured: !!url,
    preview: url ? url.slice(0, 30) + "…" : null,
  });
}

export async function PATCH(req: NextRequest) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;
  const denied = requirePermission(ctx, PERMISSIONS.SETTINGS_ORG);
  if (denied) return denied;

  const body = await req.json().catch(() => null);
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid input" }, { status: 400 });

  await prisma.organization.update({
    where: { id: ctx.organizationId },
    data: { slackWebhookUrl: parsed.data.webhookUrl },
  });

  await writeAudit({
    organizationId: ctx.organizationId,
    actorId: ctx.userId,
    action: "org.slack.updated",
    resourceType: "Organization",
    resourceId: ctx.organizationId,
    diff: { configured: !!parsed.data.webhookUrl },
  });

  return NextResponse.json({ ok: true });
}

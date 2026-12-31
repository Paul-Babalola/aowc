import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";
import { requirePermission, PERMISSIONS } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db/client";

const PROVIDERS = ["github", "gitlab", "jira", "teams", "drive"] as const;

const schema = z.object({
  provider: z.enum(PROVIDERS),
  config: z.record(z.string(), z.unknown()).default({}),
  isActive: z.boolean().default(true),
});

export async function GET() {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;
  const permErr = requirePermission(ctx, PERMISSIONS.SETTINGS_ORG);
  if (permErr) return permErr;

  const integrations = await prisma.integrationConfig.findMany({
    where: { organizationId: ctx.organizationId },
    select: { id: true, provider: true, isActive: true, createdAt: true, config: true },
  });
  return NextResponse.json(integrations);
}

export async function PUT(req: NextRequest) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;
  const permErr = requirePermission(ctx, PERMISSIONS.SETTINGS_ORG);
  if (permErr) return permErr;

  const body = await req.json().catch(() => ({}));
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const configJson = parsed.data.config as Prisma.InputJsonValue;
  const integration = await prisma.integrationConfig.upsert({
    where: {
      organizationId_provider: {
        organizationId: ctx.organizationId,
        provider: parsed.data.provider,
      },
    },
    create: { organizationId: ctx.organizationId, provider: parsed.data.provider, config: configJson, isActive: parsed.data.isActive },
    update: { config: configJson, isActive: parsed.data.isActive },
  });
  return NextResponse.json(integration);
}

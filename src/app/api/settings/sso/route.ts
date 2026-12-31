import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";
import { requirePermission, PERMISSIONS } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db/client";

const schema = z.object({
  provider: z.enum(["google", "microsoft"]),
  clientId: z.string().min(1),
  clientSecret: z.string(),  // empty = keep existing on update
  tenantId: z.string().optional().nullable(),
  domain: z.string().optional().nullable(),
  isActive: z.boolean().default(true),
});

export async function GET() {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;
  const permErr = requirePermission(ctx, PERMISSIONS.SETTINGS_ORG);
  if (permErr) return permErr;

  const config = await prisma.sSOConfig.findUnique({
    where: { organizationId: ctx.organizationId },
  });
  if (!config) return NextResponse.json(null);
  // Never return clientSecret
  const { clientSecret: _, ...safe } = config;
  return NextResponse.json(safe);
}

export async function PUT(req: NextRequest) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;
  const permErr = requirePermission(ctx, PERMISSIONS.SETTINGS_ORG);
  if (permErr) return permErr;

  const body = await req.json().catch(() => ({}));
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const { clientSecret, ...rest } = parsed.data;
  const updateData = clientSecret ? { ...rest, clientSecret } : rest;
  const config = await prisma.sSOConfig.upsert({
    where: { organizationId: ctx.organizationId },
    create: { organizationId: ctx.organizationId, ...rest, clientSecret },
    update: updateData,
  });
  const { clientSecret: _, ...safe } = config;
  return NextResponse.json(safe);
}

export async function DELETE() {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;
  const permErr = requirePermission(ctx, PERMISSIONS.SETTINGS_ORG);
  if (permErr) return permErr;

  await prisma.sSOConfig.deleteMany({ where: { organizationId: ctx.organizationId } });
  return NextResponse.json({ ok: true });
}

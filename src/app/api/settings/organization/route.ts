import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";
import { requirePermission, PERMISSIONS } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db/client";
import { writeAudit } from "@/lib/db/audit";

const patchSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  locale: z.string().optional(),
});

export async function GET(req: NextRequest) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;

  const org = await prisma.organization.findUnique({
    where: { id: ctx.organizationId },
    select: { id: true, name: true, slug: true, locale: true, status: true, createdAt: true },
  });

  if (!org) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ org });
}

export async function PATCH(req: NextRequest) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;
  const denied = requirePermission(ctx, PERMISSIONS.SETTINGS_ORG);
  if (denied) return denied;

  const body = await req.json().catch(() => null);
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid input" }, { status: 400 });

  const org = await prisma.organization.update({
    where: { id: ctx.organizationId },
    data: parsed.data,
    select: { id: true, name: true, slug: true, locale: true, status: true },
  });

  await writeAudit({ organizationId: ctx.organizationId, actorId: ctx.userId, action: "org.settings.updated", resourceType: "Organization", resourceId: ctx.organizationId, diff: parsed.data });

  return NextResponse.json({ org });
}

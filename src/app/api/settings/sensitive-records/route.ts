import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/client";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";
import { requirePermission, PERMISSIONS } from "@/lib/auth/permissions";

const createSchema = z.object({
  resourceType: z.enum(["project", "document", "knowledge"]),
  resourceId: z.string().min(1),
  classification: z.enum(["HR", "FINANCIAL", "COMPLIANCE", "CUSTOMER", "RESTRICTED"]),
  ownerId: z.string().min(1),
});

export async function GET(_req: NextRequest) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;

  const records = await prisma.sensitiveRecord.findMany({
    where: { organizationId: ctx.organizationId },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json(records);
}

export async function POST(req: NextRequest) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;
  const denied = requirePermission(ctx, PERMISSIONS.SETTINGS_ORG);
  if (denied) return denied;

  const body = await req.json().catch(() => null);
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const record = await prisma.sensitiveRecord.create({
    data: {
      organizationId: ctx.organizationId,
      createdById: ctx.userId,
      ...parsed.data,
    },
  });

  return NextResponse.json(record, { status: 201 });
}

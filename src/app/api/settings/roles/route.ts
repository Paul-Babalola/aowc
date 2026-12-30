import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";
import { prisma } from "@/lib/db/client";

const createSchema = z.object({
  name: z.string().min(1).max(60),
  permissions: z.array(z.string()),
});

export async function GET(req: NextRequest) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;

  const roles = await prisma.orgRole.findMany({
    where: { organizationId: ctx.organizationId },
    orderBy: [{ isSystem: "desc" }, { name: "asc" }],
  });

  return NextResponse.json({ roles });
}

export async function POST(req: NextRequest) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;

  const body = await req.json().catch(() => null);
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid input" }, { status: 400 });

  const existing = await prisma.orgRole.findUnique({
    where: { organizationId_name: { organizationId: ctx.organizationId, name: parsed.data.name } },
  });
  if (existing) return NextResponse.json({ error: "Role name already exists" }, { status: 409 });

  const role = await prisma.orgRole.create({
    data: {
      organizationId: ctx.organizationId,
      name: parsed.data.name,
      permissions: parsed.data.permissions,
    },
  });

  return NextResponse.json({ role }, { status: 201 });
}

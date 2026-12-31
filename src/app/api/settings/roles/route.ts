import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";
import { requirePermission, PERMISSIONS } from "@/lib/auth/permissions";

// All valid permission strings, including the wildcard admin grant
const VALID_PERMS = [...Object.values(PERMISSIONS), "*"] as unknown as [string, ...string[]];
import { prisma } from "@/lib/db/client";
import { writeAudit } from "@/lib/db/audit";

const createSchema = z.object({
  name: z.string().min(1).max(60),
  permissions: z.array(z.enum(VALID_PERMS)),
});

export async function GET(req: NextRequest) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;

  const roles = await prisma.orgRole.findMany({
    where: { organizationId: ctx.organizationId },
    orderBy: [{ isSystem: "desc" }, { name: "asc" }],
    take: 500,
  });

  return NextResponse.json({ roles });
}

export async function POST(req: NextRequest) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;
  const denied = requirePermission(ctx, PERMISSIONS.ROLES_MANAGE);
  if (denied) return denied;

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

  await writeAudit({
    organizationId: ctx.organizationId,
    actorId: ctx.userId,
    action: "role.created",
    resourceType: "OrgRole",
    resourceId: role.id,
    diff: { name: role.name },
  });

  return NextResponse.json({ role }, { status: 201 });
}

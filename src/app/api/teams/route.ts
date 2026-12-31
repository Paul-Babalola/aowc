import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/client";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";
import { requirePermission, PERMISSIONS } from "@/lib/auth/permissions";
import { writeAudit } from "@/lib/db/audit";

const createSchema = z.object({
  name: z.string().min(1).max(100),
  departmentId: z.string().min(1),
});

export async function GET(_req: NextRequest) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;

  const teams = await prisma.team.findMany({
    where: { department: { organizationId: ctx.organizationId } },
    include: {
      department: { select: { id: true, name: true } },
      _count: { select: { members: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 200,
  });

  return NextResponse.json(teams);
}

export async function POST(req: NextRequest) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;
  const denied = requirePermission(ctx, PERMISSIONS.TEAMS_MANAGE);
  if (denied) return denied;

  const body = await req.json().catch(() => null);
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const dept = await prisma.department.findFirst({
    where: { id: parsed.data.departmentId, organizationId: ctx.organizationId },
  });
  if (!dept) return NextResponse.json({ error: "Department not found" }, { status: 404 });

  const team = await prisma.team.create({
    data: {
      name: parsed.data.name,
      departmentId: parsed.data.departmentId,
    },
    include: {
      department: { select: { id: true, name: true } },
    },
  });

  await writeAudit({ organizationId: ctx.organizationId, actorId: ctx.userId, action: "team.created", resourceType: "Team", resourceId: team.id, diff: { name: team.name } });

  return NextResponse.json(team, { status: 201 });
}

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/client";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";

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
  });

  return NextResponse.json(teams);
}

export async function POST(req: NextRequest) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;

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

  return NextResponse.json(team, { status: 201 });
}

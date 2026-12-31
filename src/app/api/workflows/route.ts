import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/client";
import { getOrgOrUnauthorized, isNextResponse } from "@/lib/workflows/get-org";
import { requirePermission, PERMISSIONS } from "@/lib/auth/permissions";
import { writeAudit } from "@/lib/db/audit";

const createSchema = z.object({
  name: z.string().min(1).max(200),
  description: z.string().optional(),
  stepsJson: z.array(z.unknown()).optional(),
});

export async function GET(req: NextRequest) {
  const ctx = await getOrgOrUnauthorized();
  if (isNextResponse(ctx)) return ctx;

  const { searchParams } = new URL(req.url);
  const status = searchParams.get("status") ?? undefined;

  const limit = Math.min(parseInt(searchParams.get("limit") ?? "100"), 500);

  const definitions = await prisma.workflowDefinition.findMany({
    where: {
      organizationId: ctx.organizationId,
      ...(status ? { status: status as "DRAFT" | "ACTIVE" | "ARCHIVED" } : {}),
    },
    orderBy: { updatedAt: "desc" },
    take: limit,
    select: {
      id: true,
      name: true,
      description: true,
      version: true,
      status: true,
      processOwnerId: true,
      publishedAt: true,
      createdAt: true,
      updatedAt: true,
      _count: { select: { instances: true } },
    },
  });

  return NextResponse.json({ definitions });
}

export async function POST(req: NextRequest) {
  const ctx = await getOrgOrUnauthorized();
  if (isNextResponse(ctx)) return ctx;
  const denied = requirePermission(ctx, PERMISSIONS.WORKFLOWS_CREATE);
  if (denied) return denied;

  const body = await req.json().catch(() => null);
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const def = await prisma.workflowDefinition.create({
    data: {
      organizationId: ctx.organizationId,
      name: parsed.data.name,
      description: parsed.data.description,
      stepsJson: (parsed.data.stepsJson as object[]) ?? [],
      createdById: ctx.userId,
    },
  });

  await writeAudit({
    organizationId: ctx.organizationId,
    actorId: ctx.userId,
    action: "workflow.created",
    resourceType: "WorkflowDefinition",
    resourceId: def.id,
    diff: { name: def.name },
  });

  return NextResponse.json({ definition: def }, { status: 201 });
}

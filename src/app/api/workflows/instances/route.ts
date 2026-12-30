import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";
import { getOrgOrUnauthorized, isNextResponse } from "@/lib/workflows/get-org";

export async function GET(req: NextRequest) {
  const ctx = await getOrgOrUnauthorized();
  if (isNextResponse(ctx)) return ctx;

  const { searchParams } = new URL(req.url);
  const status = searchParams.get("status") ?? undefined;
  const take = Math.min(Number(searchParams.get("take") ?? 50), 100);
  const skip = Number(searchParams.get("skip") ?? 0);

  const definitions = await prisma.workflowDefinition.findMany({
    where: { organizationId: ctx.organizationId },
    select: { id: true },
  });
  const defIds = definitions.map((d) => d.id);

  const [instances, total] = await Promise.all([
    prisma.workflowInstance.findMany({
      where: {
        definitionId: { in: defIds },
        ...(status ? { status: status as "RUNNING" | "PAUSED" | "WAITING_APPROVAL" | "COMPLETED" | "CANCELLED" | "FAILED" } : {}),
      },
      orderBy: { startedAt: "desc" },
      take,
      skip,
      include: {
        definition: { select: { id: true, name: true } },
        _count: { select: { exceptions: true } },
      },
    }),
    prisma.workflowInstance.count({
      where: {
        definitionId: { in: defIds },
        ...(status ? { status: status as "RUNNING" | "PAUSED" | "WAITING_APPROVAL" | "COMPLETED" | "CANCELLED" | "FAILED" } : {}),
      },
    }),
  ]);

  return NextResponse.json({ instances, total, take, skip });
}

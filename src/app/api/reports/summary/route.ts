import { NextResponse } from "next/server";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";
import { prisma } from "@/lib/db/client";

export async function GET() {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;

  const orgId = ctx.organizationId;

  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);

  const [totalProjects, activeProjects, tasksByStatus, activeWorkflows] = await Promise.all([
    prisma.project.count({ where: { organizationId: orgId } }),
    prisma.project.count({ where: { organizationId: orgId, status: "ACTIVE" } }),
    prisma.task.groupBy({
      by: ["status"],
      where: { project: { organizationId: orgId } },
      _count: { status: true },
    }),
    prisma.workflowInstance.count({
      where: { definition: { organizationId: orgId }, status: "RUNNING" },
    }),
  ]);

  return NextResponse.json({
    projects: { total: totalProjects, active: activeProjects },
    tasks: tasksByStatus.reduce<Record<string, number>>((acc, r) => {
      acc[r.status] = r._count.status;
      return acc;
    }, {}),
    workflows: { active: activeWorkflows },
  });
}

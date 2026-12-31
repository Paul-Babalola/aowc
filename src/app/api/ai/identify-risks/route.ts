import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";
import { prisma } from "@/lib/db/client";
import { askClaude, AI_ENABLED } from "@/lib/ai/client";

const schema = z.object({ projectId: z.string() });

export async function POST(req: NextRequest): Promise<NextResponse> {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;

  const body = await req.json().catch(() => ({}));
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "projectId required" }, { status: 400 });

  const { projectId } = parsed.data;

  const project = await prisma.project.findFirst({
    where: { id: projectId, organizationId: ctx.organizationId },
    select: {
      name: true,
      health: true,
      progress: true,
      estimatedBudget: true,
      approvedBudget: true,
    },
  });
  if (!project) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const [openBlockers, overdueTasks, spentBudget, exceptions] = await Promise.all([
    prisma.blocker.findMany({
      where: { projectId, status: "OPEN" },
      select: { title: true, impact: true },
      take: 10,
    }),
    prisma.task.count({
      where: {
        projectId,
        statusCategory: { notIn: ["COMPLETED", "CANCELLED"] },
        dueDate: { lt: new Date() },
      },
    }),
    prisma.budgetEntry.aggregate({
      where: { projectId, type: "SPENT" },
      _sum: { amount: true },
    }),
    prisma.workflowException.count({
      where: { instance: { definition: { organizationId: ctx.organizationId } }, status: "OPEN" },
    }),
  ]);

  const spent = Number(spentBudget._sum.amount ?? 0);
  const approved = Number(project.approvedBudget ?? project.estimatedBudget ?? 0);
  const budgetPercent = approved > 0 ? Math.round((spent / approved) * 100) : 0;

  if (!AI_ENABLED) {
    return NextResponse.json({
      risks: [
        openBlockers.length > 0 && { risk: `${openBlockers.length} open blocker(s)`, severity: "HIGH", mitigation: "Assign owners and set deadlines for each blocker." },
        overdueTasks > 0 && { risk: `${overdueTasks} overdue task(s)`, severity: "MEDIUM", mitigation: "Review and reprioritize overdue tasks." },
        budgetPercent > 80 && { risk: `Budget at ${budgetPercent}% of approved`, severity: "HIGH", mitigation: "Request budget review and limit new spend." },
      ].filter(Boolean),
    });
  }

  const prompt = `Project: ${project.name}
Health: ${project.health} | Progress: ${project.progress}%
Open blockers (${openBlockers.length}): ${openBlockers.map((b) => b.title).join(", ") || "none"}
Overdue tasks: ${overdueTasks}
Budget used: ${budgetPercent}% of approved
Open workflow exceptions: ${exceptions}

Identify the top 3 risks and suggest a mitigation for each. Reply ONLY with valid JSON:
[{"risk":"...","severity":"HIGH"|"MEDIUM"|"LOW","mitigation":"..."}]`;

  try {
    const text = await askClaude(prompt, "You are a project risk analyst. Be concise.");
    const json = text.match(/\[[\s\S]*\]/)?.[0];
    const risks = json ? (JSON.parse(json) as { risk: string; severity: string; mitigation: string }[]) : [];
    return NextResponse.json({ risks });
  } catch {
    return NextResponse.json({ risks: [] });
  }
}

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";
import { prisma } from "@/lib/db/client";
import { askClaude, AI_ENABLED } from "@/lib/ai/client";

const schema = z.object({ projectId: z.string() });

export async function POST(req: NextRequest) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;

  if (!AI_ENABLED) {
    return NextResponse.json({ error: "AI not configured" }, { status: 503 });
  }

  const body = await req.json().catch(() => ({}));
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const project = await prisma.project.findFirst({
    where: { id: parsed.data.projectId, organizationId: ctx.organizationId },
    select: { name: true, description: true, status: true, health: true, progress: true },
  });
  if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404 });

  const [taskStats, blockerCount, recentCompleted, milestones] = await Promise.all([
    prisma.task.groupBy({
      by: ["statusCategory"],
      where: { projectId: parsed.data.projectId },
      _count: true,
    }),
    prisma.blocker.count({ where: { projectId: parsed.data.projectId, status: "OPEN" } }),
    prisma.task.findMany({
      where: { projectId: parsed.data.projectId, statusCategory: "COMPLETED" },
      orderBy: { completedAt: "desc" },
      take: 5,
      select: { title: true, completedAt: true },
    }),
    prisma.milestone.findMany({
      where: { projectId: parsed.data.projectId },
      orderBy: { dueDate: "asc" },
      take: 8,
      select: { title: true, dueDate: true, status: true },
    }),
  ]);

  const openTasks = taskStats.find((s) => s.statusCategory === "ACTIVE")?._count ?? 0;
  const doneTasks = taskStats.find((s) => s.statusCategory === "COMPLETED")?._count ?? 0;
  const overdueTasks = await prisma.task.count({
    where: {
      projectId: parsed.data.projectId,
      statusCategory: { notIn: ["COMPLETED", "CANCELLED"] },
      dueDate: { lt: new Date() },
    },
  });

  const completedMilestones = milestones.filter((m) => m.status === "COMPLETED").slice(-5);
  const upcomingMilestones = milestones
    .filter((m) => m.status !== "COMPLETED" && m.dueDate && m.dueDate > new Date())
    .slice(0, 3);

  const prompt = `Project: ${project.name}
Description: ${project.description ?? "N/A"}
Status: ${project.status} | Health: ${project.health} | Progress: ${project.progress}%
Open tasks: ${openTasks} | Completed: ${doneTasks} | Overdue: ${overdueTasks}
Open blockers: ${blockerCount}
Recently completed milestones: ${completedMilestones.map((m) => m.title).join(", ") || "none"}
Upcoming milestones: ${upcomingMilestones.map((m) => `${m.title} (due ${m.dueDate?.toLocaleDateString("en", { month: "short", day: "numeric" })})`).join(", ") || "none"}
Recent completions: ${recentCompleted.map((t) => t.title).join(", ") || "none"}

Summarize the current state of this project in 2–3 sentences for a manager, highlighting progress made, any risks, and upcoming priorities. Be specific and concise.`;

  try {
    const summary = await askClaude(prompt);
    return NextResponse.json({ summary });
  } catch {
    return NextResponse.json({ error: "AI request failed" }, { status: 502 });
  }
}

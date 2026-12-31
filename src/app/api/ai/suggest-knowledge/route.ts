import { NextRequest, NextResponse } from "next/server";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";
import { prisma } from "@/lib/db/client";
import { askClaude, AI_ENABLED } from "@/lib/ai/client";

export async function POST(_req: NextRequest): Promise<NextResponse> {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;

  const perms = ctx.permissions as string[];
  if (!perms.includes("*") && !perms.includes("MANAGE_ROLES")) {
    return NextResponse.json({ error: "Admin only" }, { status: 403 });
  }

  const [completedProjects, frequentWorkflows, approvedProposals] = await Promise.all([
    prisma.project.findMany({
      where: { organizationId: ctx.organizationId, status: "COMPLETED" },
      orderBy: { updatedAt: "desc" },
      take: 5,
      select: {
        name: true,
        description: true,
        tasks: { select: { title: true }, take: 10 },
      },
    }),
    prisma.workflowDefinition.findMany({
      where: { organizationId: ctx.organizationId },
      select: {
        name: true,
        description: true,
        _count: { select: { instances: true } },
      },
      orderBy: { updatedAt: "desc" },
      take: 10,
    }),
    prisma.proposal.findMany({
      where: { organizationId: ctx.organizationId, status: "APPROVED" },
      orderBy: { updatedAt: "desc" },
      take: 5,
      select: { title: true, description: true },
    }),
  ]);

  const frequentOnes = frequentWorkflows.filter((w) => w._count.instances >= 3);

  if (!AI_ENABLED) {
    return NextResponse.json({ suggestions: [] });
  }

  const context = `
Completed projects (${completedProjects.length}):
${completedProjects.map((p) => `- ${p.name}: ${p.description ?? ""} | Tasks: ${p.tasks.map((t) => t.title).join(", ")}`).join("\n")}

Frequently run workflows (${frequentOnes.length}):
${frequentOnes.map((w) => `- ${w.name} (${w._count.instances} runs): ${w.description ?? ""}`).join("\n")}

Approved proposals (${approvedProposals.length}):
${approvedProposals.map((p) => `- ${p.title}: ${p.description.slice(0, 150)}`).join("\n")}
`;

  const prompt = `${context}

Based on this organizational activity, suggest 3 knowledge items to document as best practices. Reply ONLY with valid JSON:
[{"title":"...","content":"...","classification":"SUGGESTED","tags":["tag1","tag2"]}]`;

  try {
    const text = await askClaude(prompt, "You are an organizational learning analyst. Be concise and practical.");
    const json = text.match(/\[[\s\S]*\]/)?.[0];
    const suggestions = json
      ? (JSON.parse(json) as { title: string; content: string; classification: string; tags: string[] }[])
      : [];
    return NextResponse.json({ suggestions });
  } catch {
    return NextResponse.json({ suggestions: [] });
  }
}

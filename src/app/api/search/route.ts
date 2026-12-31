import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";
import { getSessionWithMember } from "@/lib/auth/session";

export async function GET(req: NextRequest) {
  const ctx = await getSessionWithMember();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const orgId = ctx.member.organizationId;
  const q = req.nextUrl.searchParams.get("q")?.trim() ?? "";
  if (!q) return NextResponse.json([]);

  const contains = { contains: q, mode: "insensitive" as const };
  const LIMIT = 5;

  const [projects, members, proposals, knowledge, workflows] = await Promise.all([
    prisma.project.findMany({
      where: { organizationId: orgId, OR: [{ name: contains }, { description: contains }] },
      select: { id: true, name: true, status: true },
      take: LIMIT,
    }),
    prisma.organizationMember.findMany({
      where: {
        organizationId: orgId,
        OR: [
          { user: { name: contains } },
          { user: { email: contains } },
          { positionTitle: contains },
        ],
      },
      select: { id: true, positionTitle: true, user: { select: { name: true, email: true } } },
      take: LIMIT,
    }),
    prisma.proposal.findMany({
      where: { organizationId: orgId, OR: [{ title: contains }, { description: contains }] },
      select: { id: true, title: true, status: true },
      take: LIMIT,
    }),
    prisma.knowledgeItem.findMany({
      where: { organizationId: orgId, OR: [{ title: contains }, { content: contains }] },
      select: { id: true, title: true, classification: true },
      take: LIMIT,
    }),
    prisma.workflowDefinition.findMany({
      where: { organizationId: orgId, OR: [{ name: contains }, { description: contains }] },
      select: { id: true, name: true, status: true },
      take: LIMIT,
    }),
  ]);

  const results = [
    ...projects.map((p) => ({
      id: `project-${p.id}`,
      label: p.name,
      sub: p.status.charAt(0) + p.status.slice(1).toLowerCase().replace(/_/g, " "),
      href: `/projects/${p.id}/list`,
      type: "project" as const,
    })),
    ...members.map((m) => ({
      id: `member-${m.id}`,
      label: m.user.name ?? m.user.email,
      sub: m.positionTitle ?? m.user.email,
      href: `/people/${m.id}`,
      type: "person" as const,
    })),
    ...proposals.map((p) => ({
      id: `proposal-${p.id}`,
      label: p.title,
      sub: p.status.charAt(0) + p.status.slice(1).toLowerCase().replace(/_/g, " "),
      href: `/proposals/${p.id}`,
      type: "proposal" as const,
    })),
    ...knowledge.map((k) => ({
      id: `knowledge-${k.id}`,
      label: k.title,
      sub: k.classification.charAt(0) + k.classification.slice(1).toLowerCase(),
      href: `/knowledge/${k.id}`,
      type: "knowledge" as const,
    })),
    ...workflows.map((w) => ({
      id: `workflow-${w.id}`,
      label: w.name,
      sub: w.status.charAt(0) + w.status.slice(1).toLowerCase(),
      href: `/workflows/${w.id}`,
      type: "workflow" as const,
    })),
  ];

  return NextResponse.json(results);
}

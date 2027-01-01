import { prisma } from "@/lib/db/client";

type Format = "json" | "csv";

function toCSV(rows: Record<string, unknown>[]): string {
  if (!rows.length) return "";
  const headers = Object.keys(rows[0]);
  const escape = (v: unknown) => {
    const s = v === null || v === undefined ? "" : String(v);
    return s.includes(",") || s.includes('"') || s.includes("\n")
      ? `"${s.replace(/"/g, '""')}"`
      : s;
  };
  return [headers.join(","), ...rows.map((r) => headers.map((k) => escape(r[k])).join(","))].join(
    "\r\n",
  );
}

function isoDate(d: Date | null | undefined): string {
  return d ? d.toISOString() : "";
}

/**
 * Builds a comprehensive JSON export of the org, excluding secrets.
 * Returns the serialized payload and a manifest summarising entity counts.
 */
async function buildExport(
  orgId: string,
  categories: string[],
  format: Format,
): Promise<{ payload: string; manifest: Record<string, number> }> {
  const want = (cat: string) => categories.includes("all") || categories.includes(cat);

  const [
    org,
    projects,
    tasks,
    milestones,
    members,
    teams,
    workflows,
    workflowInstances,
    proposals,
    knowledgeItems,
    auditLogs,
  ] = await Promise.all([
    prisma.organization.findUnique({
      where: { id: orgId },
      select: { id: true, name: true, createdAt: true, slug: true },
    }),
    want("projects")
      ? prisma.project.findMany({
          where: { organizationId: orgId, isTemplate: false },
          select: {
            id: true,
            name: true,
            status: true,
            health: true,
            progressMode: true,
            progress: true,
            startDate: true,
            targetDate: true,
            createdAt: true,
            updatedAt: true,
          },
        })
      : [],
    want("tasks")
      ? prisma.task.findMany({
          where: { project: { organizationId: orgId } },
          select: {
            id: true,
            title: true,
            status: true,
            priority: true,
            dueDate: true,
            completedAt: true,
            weight: true,
            createdAt: true,
          },
          take: 10000,
        })
      : [],
    want("milestones")
      ? prisma.milestone.findMany({
          where: { project: { organizationId: orgId } },
          select: { id: true, title: true, status: true, dueDate: true, createdAt: true },
          take: 5000,
        })
      : [],
    want("members")
      ? prisma.organizationMember.findMany({
          where: { organizationId: orgId },
          select: {
            id: true,
            positionTitle: true,
            status: true,
            joinedAt: true,
            weeklyCapacityHours: true,
            user: { select: { name: true, email: true } },
          },
        })
      : [],
    want("teams")
      ? prisma.team.findMany({
          where: { department: { organizationId: orgId } },
          select: { id: true, name: true, createdAt: true },
        })
      : [],
    want("workflows")
      ? prisma.workflowDefinition.findMany({
          where: { organizationId: orgId },
          select: { id: true, name: true, status: true, createdAt: true },
        })
      : [],
    want("workflow_instances")
      ? prisma.workflowInstance.findMany({
          where: { definition: { organizationId: orgId } },
          select: {
            id: true,
            status: true,
            currentStep: true,
            startedAt: true,
            completedAt: true,
            createdAt: true,
          },
          take: 5000,
        })
      : [],
    want("proposals")
      ? prisma.proposal.findMany({
          where: { organizationId: orgId },
          select: { id: true, title: true, status: true, type: true, createdAt: true },
        })
      : [],
    want("knowledge")
      ? prisma.knowledgeItem.findMany({
          where: { organizationId: orgId },
          select: {
            id: true,
            title: true,
            classification: true,
            tags: true,
            fileUrl: true,
            mimeType: true,
            version: true,
            indexedAt: true,
            createdAt: true,
            updatedAt: true,
          },
        })
      : [],
    want("audit")
      ? prisma.auditLog.findMany({
          where: { organizationId: orgId },
          orderBy: { createdAt: "desc" },
          take: 20000,
          select: {
            id: true,
            action: true,
            resourceType: true,
            resourceId: true,
            createdAt: true,
          },
        })
      : [],
  ]);

  const flatMembers = (
    members as Array<{
      id: string;
      positionTitle: string | null;
      status: string;
      joinedAt: Date;
      weeklyCapacityHours: number;
      user: { name: string | null; email: string };
    }>
  ).map((m) => ({
    id: m.id,
    name: m.user.name ?? "",
    email: m.user.email,
    positionTitle: m.positionTitle ?? "",
    status: m.status,
    joinedAt: isoDate(m.joinedAt),
    weeklyCapacityHours: m.weeklyCapacityHours,
  }));

  const manifest: Record<string, number> = {
    projects: projects.length,
    tasks: tasks.length,
    milestones: milestones.length,
    members: flatMembers.length,
    teams: teams.length,
    workflows: workflows.length,
    workflowInstances: workflowInstances.length,
    proposals: proposals.length,
    knowledgeItems: knowledgeItems.length,
    auditLogs: auditLogs.length,
  };

  // IMPORTANT: OAuth client secrets, webhook signing secrets, and raw session tokens
  // are intentionally excluded from this export. The manifest records this omission.
  const omissions = ["oauth_client_secrets", "webhook_signing_secrets", "session_tokens"];

  if (format === "csv") {
    const sections = [
      `# MANIFEST\nomissions: ${omissions.join(", ")}\n`,
      `# PROJECTS\n${toCSV(projects.map((p) => ({ ...p, startDate: isoDate(p.startDate as Date | null), targetDate: isoDate(p.targetDate as Date | null), createdAt: isoDate(p.createdAt), updatedAt: isoDate(p.updatedAt) })))}\n`,
      `# MEMBERS\n${toCSV(flatMembers)}\n`,
      `# TASKS\n${toCSV(tasks.map((t) => ({ ...t, dueDate: isoDate(t.dueDate as Date | null), completedAt: isoDate(t.completedAt as Date | null), createdAt: isoDate(t.createdAt) })))}\n`,
      `# PROPOSALS\n${toCSV(proposals.map((p) => ({ ...p, createdAt: isoDate(p.createdAt) })))}\n`,
      `# WORKFLOWS\n${toCSV(workflows.map((w) => ({ ...w, createdAt: isoDate(w.createdAt) })))}\n`,
      `# KNOWLEDGE\n${toCSV(knowledgeItems.map((k) => ({ ...k, indexedAt: isoDate(k.indexedAt as Date | null), createdAt: isoDate(k.createdAt), updatedAt: isoDate(k.updatedAt), tags: k.tags.join("|") })))}\n`,
    ].join("\n");
    return { payload: sections, manifest };
  }

  const data = {
    exportedAt: new Date().toISOString(),
    omissions,
    manifest,
    org,
    projects,
    tasks,
    milestones,
    members: flatMembers,
    teams,
    workflows,
    workflowInstances,
    proposals,
    knowledgeItems,
    auditLogs,
  };

  return { payload: JSON.stringify(data, null, 2), manifest };
}

/** Runs the export job identified by jobId. Updates ExportJob status in place. */
export async function runOrgExport(jobId: string): Promise<void> {
  const job = await prisma.exportJob.findUnique({ where: { id: jobId } });
  if (!job) throw new Error(`ExportJob ${jobId} not found`);

  await prisma.exportJob.update({ where: { id: jobId }, data: { status: "RUNNING" } });

  const { payload, manifest } = await buildExport(
    job.organizationId,
    job.categories,
    job.format as "json" | "csv",
  );

  // Store the export as a data-URL so callers can download without external storage.
  // In production this would be replaced with a signed Supabase Storage URL.
  const mimeType = job.format === "csv" ? "text/csv" : "application/json";
  const dataUrl = `data:${mimeType};base64,${Buffer.from(payload).toString("base64")}`;

  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 h

  await prisma.exportJob.update({
    where: { id: jobId },
    data: {
      status: "COMPLETED",
      fileUrl: dataUrl,
      expiresAt,
      completedAt: new Date(),
      // Store record count summary in fileKey for observability
      fileKey: JSON.stringify(manifest),
    },
  });
}

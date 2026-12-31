import { prisma } from "@/lib/db/client";

function extractTaskIds(text: string): string[] {
  return Array.from(text.matchAll(/#([a-z0-9]{20,})/gi), (m) => m[1]);
}

async function getSystemUserId(organizationId: string): Promise<string> {
  const member = await prisma.organizationMember.findFirst({
    where: { organizationId, status: "ACTIVE" },
    orderBy: { joinedAt: "asc" },
    select: { userId: true },
  });
  return member?.userId ?? "";
}

async function handleIssueCreated(payload: Record<string, unknown>, organizationId: string) {
  const issue = payload.issue as Record<string, unknown> | undefined;
  if (!issue) return;

  const fields = issue.fields as Record<string, unknown> | undefined;
  const issueType = String((fields?.issuetype as Record<string, unknown>)?.name ?? "");
  const summary = String(fields?.summary ?? "Jira issue");
  const url = `${String((payload.issue as Record<string, unknown>)?.self ?? "").split("/rest/")[0]}/browse/${String(issue.key ?? "")}`;
  const description = String((fields?.description as string | null | undefined) ?? "").slice(0, 500);

  const isBugOrImpediment = /bug|impediment/i.test(issueType);

  if (isBugOrImpediment) {
    const project = await prisma.project.findFirst({
      where: { organizationId, status: "ACTIVE" },
      select: { id: true },
    });
    if (!project) return;
    const ownerId = await getSystemUserId(organizationId);
    await prisma.blocker.create({
      data: {
        projectId: project.id,
        title: `[Jira] ${summary}`,
        description: `${description}\n\n[View issue](${url})`,
        raisedById: ownerId,
        status: "OPEN",
      },
    }).catch(() => null);
  } else {
    const ownerId = await getSystemUserId(organizationId);
    if (!ownerId) return;
    await prisma.knowledgeItem.create({
      data: {
        organizationId,
        title: `[Jira] ${summary}`,
        content: `${description}\n\n[View issue](${url})`,
        classification: "OBSERVED",
        sourceType: "ACTIVITY",
        createdById: ownerId,
        tags: ["jira", issueType.toLowerCase()].filter(Boolean),
      },
    }).catch(() => null);
  }
}

async function handleIssueUpdated(payload: Record<string, unknown>, organizationId: string) {
  const issue = payload.issue as Record<string, unknown> | undefined;
  if (!issue) return;

  const fields = issue.fields as Record<string, unknown> | undefined;
  const statusName = String((fields?.status as Record<string, unknown>)?.name ?? "");
  if (statusName !== "Done") return;

  const summary = String(fields?.summary ?? "");
  const taskIds = extractTaskIds(summary);
  const ownerId = await getSystemUserId(organizationId);
  if (!ownerId) return;

  for (const taskId of taskIds) {
    const task = await prisma.task.findFirst({
      where: { id: taskId, project: { organizationId } },
      select: { id: true },
    });
    if (!task) continue;
    await prisma.comment.create({
      data: {
        taskId,
        authorId: ownerId,
        body: `**Jira issue resolved**: "${summary}" marked Done in Jira.`,
      },
    }).catch(() => null);
  }
}

export async function handleJiraWebhook(
  webhookEvent: string,
  payload: Record<string, unknown>,
  organizationId: string,
): Promise<void> {
  try {
    if (webhookEvent === "jira:issue_created") {
      await handleIssueCreated(payload, organizationId);
    } else if (webhookEvent === "jira:issue_updated") {
      await handleIssueUpdated(payload, organizationId);
    }
  } catch {
    // Never throw
  }
}

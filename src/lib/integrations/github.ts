import { prisma } from "@/lib/db/client";

// Extract "#<cuid>" task ID references from commit messages
function extractTaskIds(message: string): string[] {
  const matches = message.matchAll(/#([a-z0-9]{20,})/gi);
  return Array.from(matches, (m) => m[1]);
}

async function linkCommitToTask(
  taskId: string,
  commitData: { author: string; message: string; url: string; sha: string },
  organizationId: string,
  systemUserId: string,
) {
  const task = await prisma.task.findFirst({
    where: { id: taskId, project: { organizationId } },
    select: { id: true },
  });
  if (!task) return;

  await prisma.comment.create({
    data: {
      taskId,
      authorId: systemUserId,
      body: `**GitHub commit** by ${commitData.author}\n\n> ${commitData.message}\n\n[View commit](${commitData.url}) · \`${commitData.sha.slice(0, 7)}\``,
    },
  });
}

async function handlePush(payload: Record<string, unknown>, organizationId: string) {
  const commits = (payload.commits as Array<{
    id: string;
    message: string;
    url: string;
    author?: { name?: string };
  }>) ?? [];

  // Fetch the system user once for the entire push event
  const systemMember = await prisma.organizationMember.findFirst({
    where: { organizationId, status: "ACTIVE" },
    orderBy: { joinedAt: "asc" },
    select: { userId: true },
  });
  if (!systemMember) return;

  for (const commit of commits) {
    const taskIds = extractTaskIds(commit.message);
    for (const taskId of taskIds) {
      await linkCommitToTask(
        taskId,
        {
          author: commit.author?.name ?? "Unknown",
          message: commit.message.split("\n")[0],
          url: commit.url,
          sha: commit.id,
        },
        organizationId,
        systemMember.userId,
      ).catch(() => null);
    }
  }
}

async function handlePullRequest(payload: Record<string, unknown>, organizationId: string) {
  const pr = payload.pull_request as Record<string, unknown> | undefined;
  if (!pr) return;

  const title = String(pr.title ?? "");
  const body = String(pr.body ?? "");
  const url = String(pr.html_url ?? "");
  const action = String(payload.action ?? "");
  const number = pr.number;

  const taskIds = [...extractTaskIds(title), ...extractTaskIds(body)];
  if (taskIds.length === 0) return;

  // Fetch the system user once for the entire PR event
  const systemMember = await prisma.organizationMember.findFirst({
    where: { organizationId, status: "ACTIVE" },
    orderBy: { joinedAt: "asc" },
    select: { userId: true },
  });
  if (!systemMember) return;

  for (const taskId of taskIds) {
    const task = await prisma.task.findFirst({
      where: { id: taskId, project: { organizationId } },
      select: { id: true },
    });
    if (!task) continue;

    await prisma.comment.create({
      data: {
        taskId,
        authorId: systemMember.userId,
        body: `**GitHub PR #${number} ${action}**: [${title}](${url})`,
      },
    }).catch(() => null);
  }
}

async function handleIssues(payload: Record<string, unknown>, organizationId: string) {
  if (payload.action !== "opened") return;

  const issue = payload.issue as Record<string, unknown> | undefined;
  if (!issue) return;

  const title = String(issue.title ?? "Untitled GitHub issue");
  const url = String(issue.html_url ?? "");
  const body = String(issue.body ?? "").slice(0, 500);

  const [project, systemMember] = await Promise.all([
    prisma.project.findFirst({
      where: { organizationId, status: "ACTIVE" },
      select: { id: true },
    }),
    prisma.organizationMember.findFirst({
      where: { organizationId, status: "ACTIVE" },
      orderBy: { joinedAt: "asc" },
      select: { userId: true },
    }),
  ]);
  if (!project) return;

  await prisma.blocker.create({
    data: {
      projectId: project.id,
      title: `[GitHub] ${title}`,
      description: `${body}\n\n[View issue](${url})`,
      raisedById: systemMember?.userId ?? "",
      status: "OPEN",
    },
  }).catch(() => null);
}

export async function handleGitHubWebhook(
  event: string,
  payload: Record<string, unknown>,
  organizationId: string
): Promise<void> {
  try {
    if (event === "push") {
      await handlePush(payload, organizationId);
    } else if (event === "pull_request") {
      await handlePullRequest(payload, organizationId);
    } else if (event === "issues") {
      await handleIssues(payload, organizationId);
    }
    // Silently ignore other event types
  } catch {
    // Never throw — webhook must always return 200
  }
}

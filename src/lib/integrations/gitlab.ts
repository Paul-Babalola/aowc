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

async function linkToTask(
  taskId: string,
  organizationId: string,
  body: string,
): Promise<void> {
  const task = await prisma.task.findFirst({
    where: { id: taskId, project: { organizationId } },
    select: { id: true },
  });
  if (!task) return;
  const authorId = await getSystemUserId(organizationId);
  if (!authorId) return;
  await prisma.comment.create({ data: { taskId, authorId, body } }).catch(() => null);
}

async function handlePushHook(payload: Record<string, unknown>, organizationId: string) {
  const commits = (payload.commits as Array<{
    id: string;
    message: string;
    url: string;
    author?: { name?: string };
  }>) ?? [];

  for (const commit of commits) {
    const taskIds = extractTaskIds(commit.message);
    for (const taskId of taskIds) {
      const body = `**GitLab commit** by ${commit.author?.name ?? "Unknown"}\n\n> ${commit.message.split("\n")[0]}\n\n[View commit](${commit.url}) · \`${commit.id.slice(0, 8)}\``;
      await linkToTask(taskId, organizationId, body);
    }
  }
}

async function handleMergeRequestHook(payload: Record<string, unknown>, organizationId: string) {
  const attrs = payload.object_attributes as Record<string, unknown> | undefined;
  if (!attrs) return;
  const action = String(attrs.action ?? "");
  if (action !== "open" && action !== "merge") return;

  const title = String(attrs.title ?? "");
  const url = String(attrs.url ?? "");
  const iid = attrs.iid;
  const taskIds = [...extractTaskIds(title), ...extractTaskIds(String(attrs.description ?? ""))];

  for (const taskId of taskIds) {
    const body = `**GitLab MR !${iid} ${action}d**: [${title}](${url})`;
    await linkToTask(taskId, organizationId, body);
  }
}

async function handleIssueHook(payload: Record<string, unknown>, organizationId: string) {
  const attrs = payload.object_attributes as Record<string, unknown> | undefined;
  if (!attrs || attrs.action !== "open") return;

  const projectMeta = payload.project as Record<string, unknown> | undefined;
  const projectName = String(projectMeta?.name ?? "");
  const title = String(attrs.title ?? "GitLab issue");
  const url = String(attrs.url ?? "");
  const description = String(attrs.description ?? "").slice(0, 500);

  const project = projectName
    ? await prisma.project.findFirst({
        where: { organizationId, name: { contains: projectName, mode: "insensitive" }, status: "ACTIVE" },
        select: { id: true },
      })
    : null;

  const fallbackProject = project ?? await prisma.project.findFirst({
    where: { organizationId, status: "ACTIVE" },
    select: { id: true },
  });
  if (!fallbackProject) return;

  const ownerId = await getSystemUserId(organizationId);
  await prisma.blocker.create({
    data: {
      projectId: fallbackProject.id,
      title: `[GitLab] ${title}`,
      description: `${description}\n\n[View issue](${url})`,
      raisedById: ownerId,
      status: "OPEN",
    },
  }).catch(() => null);
}

export async function handleGitLabWebhook(
  event: string,
  payload: Record<string, unknown>,
  organizationId: string,
): Promise<void> {
  try {
    if (event === "Push Hook") {
      await handlePushHook(payload, organizationId);
    } else if (event === "Merge Request Hook") {
      await handleMergeRequestHook(payload, organizationId);
    } else if (event === "Issue Hook") {
      await handleIssueHook(payload, organizationId);
    }
  } catch {
    // Never throw — webhook must always return 200
  }
}

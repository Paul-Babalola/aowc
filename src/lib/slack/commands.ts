import { prisma } from "@/lib/db/client";

interface SlackCommandPayload {
  command: string;
  text: string;
  user_id: string;
  user_name: string;
  user_email?: string;
  team_id: string;
}

interface SlackResponse {
  response_type: "ephemeral" | "in_channel";
  text: string;
}

async function findMemberByEmail(email: string) {
  return prisma.organizationMember.findFirst({
    where: { user: { email }, status: "ACTIVE" },
    include: { user: { select: { email: true } } },
  });
}

async function findFirstActiveProject(organizationId: string) {
  return prisma.project.findFirst({
    where: { organizationId, status: "ACTIVE" },
    orderBy: { updatedAt: "desc" },
  });
}

export async function handleTaskCommand(payload: SlackCommandPayload): Promise<SlackResponse> {
  const title = payload.text.trim();
  if (!title) {
    return { response_type: "ephemeral", text: "Usage: `/aowp-task <task title>`" };
  }

  if (!payload.user_email) {
    return { response_type: "ephemeral", text: "Could not identify your user. Make sure your Slack email matches your AOWP account." };
  }

  const member = await findMemberByEmail(payload.user_email);
  if (!member) {
    return { response_type: "ephemeral", text: "No AOWP account found for your Slack email. Ask your admin to invite you." };
  }

  const project = await findFirstActiveProject(member.organizationId);
  if (!project) {
    return { response_type: "ephemeral", text: "No active projects found in your organization." };
  }

  const task = await prisma.task.create({
    data: {
      title,
      projectId: project.id,
      ownerMemberId: member.id,
      status: "todo",
      statusCategory: "NOT_STARTED",
      priority: "MEDIUM",
      createdById: member.userId,
    },
  });

  return {
    response_type: "ephemeral",
    text: `Task created: *${task.title}* in _${project.name}_`,
  };
}

export async function handleBlockerCommand(payload: SlackCommandPayload): Promise<SlackResponse> {
  const title = payload.text.trim();
  if (!title) {
    return { response_type: "ephemeral", text: "Usage: `/aowp-blocker <blocker description>`" };
  }

  if (!payload.user_email) {
    return { response_type: "ephemeral", text: "Could not identify your user. Make sure your Slack email matches your AOWP account." };
  }

  const member = await findMemberByEmail(payload.user_email);
  if (!member) {
    return { response_type: "ephemeral", text: "No AOWP account found for your Slack email." };
  }

  const project = await findFirstActiveProject(member.organizationId);
  if (!project) {
    return { response_type: "ephemeral", text: "No active projects found in your organization." };
  }

  await prisma.blocker.create({
    data: {
      title,
      projectId: project.id,
      raisedById: member.userId,
      status: "OPEN",
    },
  });

  return {
    response_type: "ephemeral",
    text: `Blocker reported: *${title}* in _${project.name}_`,
  };
}

export async function handleStatusCommand(payload: SlackCommandPayload): Promise<SlackResponse> {
  if (!payload.user_email) {
    return { response_type: "ephemeral", text: "Could not identify your user." };
  }

  const member = await findMemberByEmail(payload.user_email);
  if (!member) {
    return { response_type: "ephemeral", text: "No AOWP account found for your Slack email." };
  }

  const orgId = member.organizationId;

  const [openTasks, openBlockers, activeProjects, pendingProposals] = await Promise.all([
    prisma.task.count({
      where: { project: { organizationId: orgId }, statusCategory: { notIn: ["COMPLETED", "CANCELLED"] } },
    }),
    prisma.blocker.count({ where: { project: { organizationId: orgId }, status: "OPEN" } }),
    prisma.project.count({ where: { organizationId: orgId, status: "ACTIVE" } }),
    prisma.proposal.count({ where: { organizationId: orgId, status: { in: ["SUBMITTED", "IN_REVIEW"] } } }),
  ]);

  const lines = [
    "*AOWP Organization Status*",
    `• Active Projects: ${activeProjects}`,
    `• Open Tasks: ${openTasks}`,
    `• Open Blockers: ${openBlockers}`,
    `• Pending Proposals: ${pendingProposals}`,
  ];

  return { response_type: "ephemeral", text: lines.join("\n") };
}

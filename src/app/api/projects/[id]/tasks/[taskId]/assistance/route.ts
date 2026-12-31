import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";
import { prisma } from "@/lib/db/client";
import { sendNotification } from "@/lib/db/notify";

type Params = { params: Promise<{ id: string; taskId: string }> };

export async function GET(_req: NextRequest, { params }: Params) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;
  const { id: projectId, taskId } = await params;

  const task = await prisma.task.findFirst({
    where: { id: taskId, projectId, project: { organizationId: ctx.organizationId } },
  });
  if (!task) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const requests = await prisma.assistanceRequest.findMany({
    where: { taskId },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json(requests);
}

const postSchema = z.object({
  helperId: z.string().min(1),
  reason: z.string().min(1),
});

export async function POST(req: NextRequest, { params }: Params) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;
  const { id: projectId, taskId } = await params;

  const task = await prisma.task.findFirst({
    where: { id: taskId, projectId, project: { organizationId: ctx.organizationId } },
  });
  if (!task) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await req.json().catch(() => ({}));
  const parsed = postSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const { helperId, reason } = parsed.data;

  // Verify helper is in the same org
  const helperMember = await prisma.organizationMember.findFirst({
    where: { userId: helperId, organizationId: ctx.organizationId, status: "ACTIVE" },
  });
  if (!helperMember) return NextResponse.json({ error: "Helper not found in organization" }, { status: 404 });

  const [assistanceRequest] = await prisma.$transaction([
    prisma.assistanceRequest.create({
      data: { taskId, requesterId: ctx.userId, helperId, reason },
    }),
    // Add helper as contributor without changing ownership
    prisma.taskContributor.upsert({
      where: { taskId_userId: { taskId, userId: helperId } },
      create: { taskId, userId: helperId, note: `Assistance requested: ${reason}` },
      update: {},
    }),
  ]);

  void sendNotification({
    organizationId: ctx.organizationId,
    recipientId: helperId,
    senderId: ctx.userId,
    type: "assistance_requested",
    title: "Assistance requested",
    body: `You have been asked to help with task: ${task.title}. Reason: ${reason}`,
    link: `/projects/${projectId}/tasks/${taskId}`,
  });

  return NextResponse.json(assistanceRequest, { status: 201 });
}

const patchSchema = z.object({
  requestId: z.string().min(1),
  status: z.enum(["ACCEPTED", "DECLINED", "RESOLVED"]),
  note: z.string().optional().nullable(),
});

export async function PATCH(req: NextRequest, { params }: Params) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;
  const { taskId } = await params;

  const body = await req.json().catch(() => ({}));
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const { requestId, status, note } = parsed.data;

  const request = await prisma.assistanceRequest.findFirst({
    where: { id: requestId, taskId },
  });
  if (!request) return NextResponse.json({ error: "Not found" }, { status: 404 });

  // Only the helper or the requester can update
  if (request.helperId !== ctx.userId && request.requesterId !== ctx.userId) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const updated = await prisma.assistanceRequest.update({
    where: { id: requestId },
    data: {
      status,
      note: note ?? undefined,
      resolvedAt: status === "RESOLVED" ? new Date() : undefined,
    },
  });

  return NextResponse.json(updated);
}

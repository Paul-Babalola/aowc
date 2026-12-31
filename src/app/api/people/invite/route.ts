import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/client";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";
import { requirePermission, PERMISSIONS } from "@/lib/auth/permissions";
import { sendInvitationEmail } from "@/lib/email/send";
import { writeAudit } from "@/lib/db/audit";

const inviteSchema = z.object({
  email: z.string().email(),
  roleId: z.string().min(1),
  departmentId: z.string().optional().nullable(),
  positionTitle: z.string().optional().nullable(),
});

export async function POST(req: NextRequest) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;
  const denied = requirePermission(ctx, PERMISSIONS.MEMBERS_INVITE);
  if (denied) return denied;

  const body = await req.json().catch(() => null);
  const parsed = inviteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const { email, roleId, departmentId, positionTitle } = parsed.data;

  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

  const [org, inviter] = await Promise.all([
    prisma.organization.findUnique({ where: { id: ctx.organizationId }, select: { name: true, slug: true } }),
    prisma.user.findUnique({ where: { id: ctx.userId }, select: { name: true } }),
  ]);

  const invitation = await prisma.invitation.create({
    data: {
      organizationId: ctx.organizationId,
      email: email.toLowerCase().trim(),
      roleId,
      departmentId: departmentId ?? null,
      positionTitle: positionTitle ?? null,
      invitedById: ctx.userId,
      expiresAt,
    },
  });

  await writeAudit({
    organizationId: ctx.organizationId,
    actorId: ctx.userId,
    action: "member.invited",
    resourceType: "Invitation",
    resourceId: invitation.id,
    diff: { email: invitation.email },
  });

  const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  const acceptUrl = `${baseUrl}/invitations/${invitation.token}`;
  await sendInvitationEmail(invitation.email, org?.name ?? "your organization", inviter?.name ?? null, acceptUrl);

  return NextResponse.json(invitation, { status: 201 });
}

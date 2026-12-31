import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/lib/db/client";
import { writeAudit } from "@/lib/db/audit";
import { SESSION_COOKIE_NAME } from "@/lib/auth/session";

interface Params { params: Promise<{ token: string }> }

/** GET — look up an invitation by token (used to render the acceptance page). */
export async function GET(_req: NextRequest, { params }: Params) {
  const { token } = await params;

  const invitation = await prisma.invitation.findUnique({
    where: { token },
    include: {
      organization: { select: { name: true, slug: true } },
    },
  });

  if (!invitation) {
    return NextResponse.json({ error: "Invitation not found" }, { status: 404 });
  }
  if (invitation.status !== "PENDING") {
    return NextResponse.json({ error: "Invitation is no longer valid", status: invitation.status }, { status: 410 });
  }
  if (invitation.expiresAt < new Date()) {
    await prisma.invitation.update({ where: { token }, data: { status: "EXPIRED" } });
    return NextResponse.json({ error: "Invitation has expired" }, { status: 410 });
  }

  return NextResponse.json({
    email: invitation.email,
    organization: invitation.organization,
    positionTitle: invitation.positionTitle,
    expiresAt: invitation.expiresAt,
  });
}

/** POST — accept an invitation. Requires an active session (the invited user must be logged in). */
export async function POST(_req: NextRequest, { params }: Params) {
  const { token } = await params;

  // Require the user to be signed in
  const cookieStore = await cookies();
  const sessionToken = cookieStore.get(SESSION_COOKIE_NAME())?.value;
  if (!sessionToken) {
    return NextResponse.json({ error: "You must be signed in to accept an invitation" }, { status: 401 });
  }

  const session = await prisma.session.findUnique({
    where: { token: sessionToken },
    include: { user: true },
  });
  if (!session || session.expiresAt < new Date()) {
    return NextResponse.json({ error: "Session expired" }, { status: 401 });
  }

  const invitation = await prisma.invitation.findUnique({ where: { token } });
  if (!invitation) {
    return NextResponse.json({ error: "Invitation not found" }, { status: 404 });
  }
  if (invitation.status !== "PENDING") {
    return NextResponse.json({ error: "Invitation already used or revoked" }, { status: 410 });
  }
  if (invitation.expiresAt < new Date()) {
    await prisma.invitation.update({ where: { token }, data: { status: "EXPIRED" } });
    return NextResponse.json({ error: "Invitation has expired" }, { status: 410 });
  }
  if (invitation.email.toLowerCase() !== session.user.email.toLowerCase()) {
    return NextResponse.json(
      { error: "This invitation was sent to a different email address" },
      { status: 403 },
    );
  }

  // Prevent duplicate memberships
  const existing = await prisma.organizationMember.findUnique({
    where: {
      organizationId_userId: {
        organizationId: invitation.organizationId,
        userId: session.userId,
      },
    },
  });
  if (existing) {
    // Already a member — mark invitation accepted and return the org slug
    await prisma.invitation.update({ where: { token }, data: { status: "ACCEPTED" } });
    const org = await prisma.organization.findUnique({
      where: { id: invitation.organizationId },
      select: { slug: true },
    });
    return NextResponse.json({ slug: org?.slug });
  }

  // Create membership and mark invitation accepted in a transaction
  const [, , org] = await prisma.$transaction([
    prisma.organizationMember.create({
      data: {
        organizationId: invitation.organizationId,
        userId: session.userId,
        roleId: invitation.roleId,
        departmentId: invitation.departmentId ?? null,
        positionTitle: invitation.positionTitle ?? null,
      },
    }),
    prisma.invitation.update({ where: { token }, data: { status: "ACCEPTED" } }),
    prisma.organization.findUniqueOrThrow({
      where: { id: invitation.organizationId },
      select: { slug: true },
    }),
  ]);

  await writeAudit({
    organizationId: invitation.organizationId,
    actorId: session.userId,
    action: "member.joined",
    resourceType: "OrganizationMember",
    resourceId: session.userId,
    diff: { via: "invitation", invitationId: invitation.id },
  });

  return NextResponse.json({ slug: org.slug });
}

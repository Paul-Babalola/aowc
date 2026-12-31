import React from "react";
import { cookies } from "next/headers";
import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { prisma } from "@/lib/db/client";
import { SESSION_COOKIE_NAME } from "@/lib/auth/session";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { writeAudit } from "@/lib/db/audit";

interface Props { params: Promise<{ token: string }> }

export default async function InvitationPage({ params }: Props) {
  const { token } = await params;

  const invitation = await prisma.invitation.findUnique({
    where: { token },
    include: { organization: { select: { name: true, slug: true } } },
  });

  if (!invitation) notFound();

  if (invitation.expiresAt < new Date() && invitation.status === "PENDING") {
    await prisma.invitation.update({ where: { token }, data: { status: "EXPIRED" } });
    invitation.status = "EXPIRED";
  }

  if (invitation.status !== "PENDING") {
    return (
      <PageShell>
        <CardHeader>
          <CardTitle>Invitation {invitation.status === "EXPIRED" ? "expired" : "already used"}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm" style={{ color: "var(--text-muted)" }}>
            {invitation.status === "EXPIRED"
              ? "This invitation link has expired. Ask your admin to send a new one."
              : "This invitation has already been accepted or revoked."}
          </p>
          <Button asChild variant="outline"><Link href="/login">Go to login</Link></Button>
        </CardContent>
      </PageShell>
    );
  }

  // Check if user is logged in
  const cookieStore = await cookies();
  const sessionToken = cookieStore.get(SESSION_COOKIE_NAME())?.value;

  if (!sessionToken) {
    return (
      <PageShell>
        <CardHeader><CardTitle>You&apos;re invited</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="rounded-lg border border-[var(--border)] p-4 space-y-1">
            <p className="text-sm" style={{ color: "var(--text-muted)" }}>You have been invited to join</p>
            <p className="text-lg font-semibold" style={{ color: "var(--text-primary)" }}>
              {invitation.organization.name}
            </p>
            {invitation.positionTitle && (
              <p className="text-sm" style={{ color: "var(--text-muted)" }}>
                Role: <span style={{ color: "var(--text-primary)" }}>{invitation.positionTitle}</span>
              </p>
            )}
            <p className="text-xs" style={{ color: "var(--text-muted)" }}>Sent to {invitation.email}</p>
          </div>
          <Button asChild className="w-full">
            <Link href={`/login?from=/invitations/${token}`}>Sign in to accept</Link>
          </Button>
          <p className="text-xs text-center" style={{ color: "var(--text-muted)" }}>
            Expires {new Date(invitation.expiresAt).toLocaleDateString()}
          </p>
        </CardContent>
      </PageShell>
    );
  }

  const session = await prisma.session.findUnique({
    where: { token: sessionToken },
    include: { user: true },
  });

  if (!session || session.expiresAt < new Date()) {
    return (
      <PageShell>
        <CardHeader><CardTitle>Session expired</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm" style={{ color: "var(--text-muted)" }}>Your session has expired. Sign in again to continue.</p>
          <Button asChild variant="outline">
            <Link href={`/login?from=/invitations/${token}`}>Sign in</Link>
          </Button>
        </CardContent>
      </PageShell>
    );
  }

  if (session.user.email.toLowerCase() !== invitation.email.toLowerCase()) {
    return (
      <PageShell>
        <CardHeader><CardTitle>Wrong account</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm" style={{ color: "var(--text-muted)" }}>
            This invitation was sent to <strong>{invitation.email}</strong> but you are signed in as{" "}
            <strong>{session.user.email}</strong>.
          </p>
          <Button asChild variant="outline">
            <Link href={`/login?from=/invitations/${token}`}>Sign in with the invited account</Link>
          </Button>
        </CardContent>
      </PageShell>
    );
  }

  // Auto-accept
  const existing = await prisma.organizationMember.findUnique({
    where: { organizationId_userId: { organizationId: invitation.organizationId, userId: session.userId } },
  });

  if (!existing) {
    await prisma.$transaction([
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
    ]);

    await writeAudit({
      organizationId: invitation.organizationId,
      actorId: session.userId,
      action: "member.joined",
      resourceType: "OrganizationMember",
      resourceId: session.userId,
      diff: { via: "invitation", invitationId: invitation.id },
    });
  } else {
    await prisma.invitation.update({ where: { token }, data: { status: "ACCEPTED" } });
  }

  // Set org cookie so the dashboard picks up the right org immediately
  cookieStore.set("aowp_org", invitation.organization.slug, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: session.expiresAt,
  });

  redirect("/dashboard");
}

function PageShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex items-center justify-center p-4" style={{ background: "var(--surface-bg)" }}>
      <Card className="w-full max-w-md">{children}</Card>
    </div>
  );
}

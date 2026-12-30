import { cookies } from "next/headers";
import { prisma } from "@/lib/db/client";
import type { OrganizationMember, OrgRole, Organization } from "@prisma/client";

const SESSION_COOKIE = "aowp_session";
const SESSION_DURATION_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

export interface SessionUser {
  id: string;
  email: string;
  name: string | null;
  avatarUrl: string | null;
  locale: string;
}

export interface SessionContext {
  user: SessionUser;
  member: OrganizationMember & { role: OrgRole; organization: Organization };
}

export async function createSession(userId: string, ipAddress?: string, userAgent?: string) {
  const expiresAt = new Date(Date.now() + SESSION_DURATION_MS);
  const session = await prisma.session.create({
    data: { userId, expiresAt, ipAddress, userAgent },
  });
  return session;
}

export async function getSession(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const session = await prisma.session.findUnique({
    where: { token },
    include: { user: true },
  });

  if (!session || session.expiresAt < new Date()) {
    if (session) {
      await prisma.session.delete({ where: { token } });
    }
    return null;
  }

  // Extend session on activity
  await prisma.session.update({
    where: { token },
    data: { lastActiveAt: new Date() },
  });

  return {
    id: session.user.id,
    email: session.user.email,
    name: session.user.name,
    avatarUrl: session.user.avatarUrl,
    locale: session.user.locale,
  };
}

export async function getSessionWithMember(orgSlug?: string): Promise<SessionContext | null> {
  const user = await getSession();
  if (!user) return null;

  const cookieStore = await cookies();
  const resolvedSlug = orgSlug ?? cookieStore.get("aowp_org")?.value;
  if (!resolvedSlug) return null;

  const member = await prisma.organizationMember.findFirst({
    where: {
      userId: user.id,
      organization: { slug: resolvedSlug },
      status: "ACTIVE",
    },
    include: { role: true, organization: true },
  });

  if (!member) return null;
  return { user, member };
}

export async function deleteSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (token) {
    await prisma.session.deleteMany({ where: { token } });
  }
}

export function SESSION_COOKIE_NAME() {
  return SESSION_COOKIE;
}

export function sessionCookieOptions(expiresAt: Date) {
  return {
    name: SESSION_COOKIE,
    value: "",
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    expires: expiresAt,
  };
}

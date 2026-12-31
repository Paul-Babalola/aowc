import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { verifyOtp } from "@/lib/auth/otp";
import { createSession, SESSION_COOKIE_NAME } from "@/lib/auth/session";
import { prisma } from "@/lib/db/client";

const schema = z.object({
  email: z.string().email(),
  token: z.string().length(6),
});

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  let userId: string | null;
  try {
    userId = await verifyOtp(parsed.data.email, parsed.data.token);
  } catch (err) {
    if (err instanceof Error && err.message === "TOO_MANY_ATTEMPTS") {
      return NextResponse.json({ error: "Too many attempts. Request a new code." }, { status: 429 });
    }
    throw err;
  }

  if (!userId) {
    return NextResponse.json({ error: "Invalid or expired code" }, { status: 401 });
  }

  const session = await createSession(
    userId,
    req.headers.get("x-forwarded-for") ?? undefined,
    req.headers.get("user-agent") ?? undefined,
  );

  // Find the user's first active org membership to pre-set the org context cookie
  const firstMembership = await prisma.organizationMember.findFirst({
    where: { userId, status: "ACTIVE" },
    include: { organization: { select: { slug: true } } },
    orderBy: { joinedAt: "asc" },
  });

  const res = NextResponse.json({ ok: true });
  res.cookies.set({
    name: SESSION_COOKIE_NAME(),
    value: session.token,
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: session.expiresAt,
  });

  if (firstMembership) {
    res.cookies.set({
      name: "aowp_org",
      value: firstMembership.organization.slug,
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      expires: session.expiresAt,
    });
  }

  return res;
}

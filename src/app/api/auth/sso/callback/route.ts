import { NextRequest, NextResponse } from "next/server";
import { Google, MicrosoftEntraId, decodeIdToken } from "arctic";
import { prisma } from "@/lib/db/client";
import { SESSION_COOKIE_NAME, sessionCookieOptions } from "@/lib/auth/session";

const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
const CALLBACK_URL = `${appUrl}/api/auth/sso/callback`;

export async function GET(req: NextRequest) {
  // provider and org come from cookies set during initiation — no query params needed
  const provider   = req.cookies.get("sso_provider")?.value ?? "";
  const orgSlug    = req.cookies.get("sso_org")?.value ?? "";
  const storedState    = req.cookies.get("sso_state")?.value ?? "";
  const codeVerifier   = req.cookies.get("sso_code_verifier")?.value ?? "";

  const code  = req.nextUrl.searchParams.get("code")  ?? "";
  const state = req.nextUrl.searchParams.get("state") ?? "";

  if (!code || !state || state !== storedState || !codeVerifier || !provider || !orgSlug) {
    return NextResponse.redirect(new URL("/login?error=invalid_state", appUrl));
  }

  const ssoConfig = await prisma.sSOConfig.findFirst({
    where: { organization: { slug: orgSlug }, provider, isActive: true },
    include: { organization: { select: { id: true, slug: true } } },
  });
  if (!ssoConfig) {
    return NextResponse.redirect(new URL("/login?error=sso_not_configured", appUrl));
  }

  let email: string | null = null;
  let name:  string | null = null;

  try {
    if (provider === "google") {
      const google = new Google(ssoConfig.clientId, ssoConfig.clientSecret, CALLBACK_URL);
      const tokens = await google.validateAuthorizationCode(code, codeVerifier);
      const claims = decodeIdToken(tokens.idToken()) as { email?: string; name?: string };
      email = claims.email ?? null;
      name  = claims.name  ?? null;
    } else if (provider === "microsoft") {
      const ms = new MicrosoftEntraId(
        ssoConfig.tenantId ?? "common",
        ssoConfig.clientId,
        ssoConfig.clientSecret,
        CALLBACK_URL,
      );
      const tokens = await ms.validateAuthorizationCode(code, codeVerifier);
      const claims = decodeIdToken(tokens.idToken()) as {
        email?: string;
        name?: string;
        preferred_username?: string;
      };
      email = claims.email ?? claims.preferred_username ?? null;
      name  = claims.name  ?? null;
    }
  } catch (err) {
    console.error("[SSO] token validation failed:", err);
    return NextResponse.redirect(new URL("/login?error=sso_failed", appUrl));
  }

  if (!email) {
    return NextResponse.redirect(new URL("/login?error=no_email", appUrl));
  }

  if (ssoConfig.domain && !email.endsWith(`@${ssoConfig.domain}`)) {
    return NextResponse.redirect(new URL("/login?error=domain_not_allowed", appUrl));
  }

  let user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    user = await prisma.user.create({ data: { email, name } });
  }

  const membership = await prisma.organizationMember.findFirst({
    where: { userId: user.id, organizationId: ssoConfig.organization.id, status: "ACTIVE" },
  });
  if (!membership) {
    return NextResponse.redirect(new URL("/login?error=not_a_member", appUrl));
  }

  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  const session = await prisma.session.create({ data: { userId: user.id, expiresAt } });

  const opts = sessionCookieOptions(expiresAt);
  const response = NextResponse.redirect(new URL("/dashboard", appUrl));
  response.cookies.set(SESSION_COOKIE_NAME(), session.token, {
    httpOnly: opts.httpOnly,
    secure: opts.secure,
    sameSite: opts.sameSite,
    expires: expiresAt,
    path: "/",
  });
  response.cookies.set("aowp_org", ssoConfig.organization.slug, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    expires: expiresAt,
    path: "/",
  });
  // Clean up SSO temp cookies
  response.cookies.delete("sso_state");
  response.cookies.delete("sso_code_verifier");
  response.cookies.delete("sso_org");
  response.cookies.delete("sso_provider");
  return response;
}

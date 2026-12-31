import { NextRequest, NextResponse } from "next/server";
import { Google, MicrosoftEntraId, decodeIdToken, OAuth2RequestError, ArcticFetchError } from "arctic";
import { prisma } from "@/lib/db/client";
import { SESSION_COOKIE_NAME, sessionCookieOptions } from "@/lib/auth/session";

const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
const CALLBACK_URL = `${appUrl}/api/auth/sso/callback`;

export async function GET(req: NextRequest) {
  const provider      = req.cookies.get("sso_provider")?.value ?? "";
  const orgSlug       = req.cookies.get("sso_org")?.value ?? "";
  const storedState   = req.cookies.get("sso_state")?.value ?? "";
  const codeVerifier  = req.cookies.get("sso_code_verifier")?.value ?? "";

  const code  = req.nextUrl.searchParams.get("code")  ?? "";
  const state = req.nextUrl.searchParams.get("state") ?? "";

  console.log("[SSO callback] provider:", provider, "callbackUrl:", CALLBACK_URL, "hasCode:", !!code, "stateMatch:", state === storedState, "hasVerifier:", !!codeVerifier);

  if (!code || !state || state !== storedState || !codeVerifier || !provider) {
    console.error("[SSO callback] invalid state — provider:", provider, "code:", !!code, "stateMatch:", state === storedState, "verifier:", !!codeVerifier);
    return NextResponse.redirect(new URL("/login?error=invalid_state", appUrl));
  }

  // Resolve credentials — per-org or platform-level
  let clientId: string;
  let clientSecret: string;
  let tenantId: string | null = null;
  let perOrgConfig: { domain: string | null; organization: { id: string; slug: string } } | null = null;

  if (orgSlug) {
    const ssoConfig = await prisma.sSOConfig.findFirst({
      where: { organization: { slug: orgSlug }, provider, isActive: true },
      include: { organization: { select: { id: true, slug: true } } },
    });
    if (!ssoConfig) {
      return NextResponse.redirect(new URL("/login?error=sso_not_configured", appUrl));
    }
    clientId     = ssoConfig.clientId;
    clientSecret = ssoConfig.clientSecret;
    tenantId     = ssoConfig.tenantId;
    perOrgConfig = ssoConfig;
  } else {
    clientId     = process.env.GOOGLE_CLIENT_ID ?? "";
    clientSecret = process.env.GOOGLE_CLIENT_SECRET ?? "";
    if (!clientId || !clientSecret || provider !== "google") {
      return NextResponse.redirect(new URL("/login?error=sso_not_configured", appUrl));
    }
  }

  // Exchange code for tokens
  let email: string | null = null;
  let name:  string | null = null;

  try {
    if (provider === "google") {
      const google = new Google(clientId, clientSecret, CALLBACK_URL);
      const tokens = await google.validateAuthorizationCode(code, codeVerifier);
      const claims = decodeIdToken(tokens.idToken()) as { email?: string; name?: string };
      email = claims.email ?? null;
      name  = claims.name  ?? null;
    } else if (provider === "microsoft") {
      const ms = new MicrosoftEntraId(tenantId ?? "common", clientId, clientSecret, CALLBACK_URL);
      const tokens = await ms.validateAuthorizationCode(code, codeVerifier);
      const claims = decodeIdToken(tokens.idToken()) as {
        email?: string; name?: string; preferred_username?: string;
      };
      email = claims.email ?? claims.preferred_username ?? null;
      name  = claims.name  ?? null;
    }
  } catch (err) {
    if (err instanceof OAuth2RequestError) {
      console.error("[SSO] OAuth2 error:", err.code, err.message);
      return NextResponse.redirect(new URL(`/login?error=sso_failed&detail=${err.code}`, appUrl));
    }
    if (err instanceof ArcticFetchError) {
      console.error("[SSO] network error contacting provider:", err.message);
      return NextResponse.redirect(new URL("/login?error=sso_network", appUrl));
    }
    console.error("[SSO] token validation failed:", err);
    return NextResponse.redirect(new URL("/login?error=sso_failed", appUrl));
  }

  if (!email) {
    return NextResponse.redirect(new URL("/login?error=no_email", appUrl));
  }

  // Per-org domain enforcement
  if (perOrgConfig?.domain && !email.endsWith(`@${perOrgConfig.domain}`)) {
    return NextResponse.redirect(new URL("/login?error=domain_not_allowed", appUrl));
  }

  // Find or create user
  let user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    user = await prisma.user.create({ data: { email, name } });
  }

  // Resolve target org
  let targetOrgId:   string;
  let targetOrgSlug: string;

  if (perOrgConfig) {
    targetOrgId   = perOrgConfig.organization.id;
    targetOrgSlug = perOrgConfig.organization.slug;
  } else {
    // Platform flow: derive org from email domain → SSOConfig lookup → membership fallback
    const domain = email.split("@")[1]?.toLowerCase() ?? "";
    const domainConfig = domain
      ? await prisma.sSOConfig.findFirst({
          where: { domain, isActive: true },
          include: { organization: { select: { id: true, slug: true } } },
        })
      : null;

    if (domainConfig) {
      targetOrgId   = domainConfig.organization.id;
      targetOrgSlug = domainConfig.organization.slug;
    } else {
      // Fall back to first active membership
      const membership = await prisma.organizationMember.findFirst({
        where: { userId: user.id, status: "ACTIVE" },
        include: { organization: { select: { id: true, slug: true } } },
        orderBy: { joinedAt: "asc" },
      });
      if (!membership) {
        return NextResponse.redirect(new URL("/login?error=not_a_member", appUrl));
      }
      targetOrgId   = membership.organization.id;
      targetOrgSlug = membership.organization.slug;
    }
  }

  // Confirm active membership in target org
  const membership = await prisma.organizationMember.findFirst({
    where: { userId: user.id, organizationId: targetOrgId, status: "ACTIVE" },
  });
  if (!membership) {
    return NextResponse.redirect(new URL("/login?error=not_a_member", appUrl));
  }

  // Create session
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  const session   = await prisma.session.create({ data: { userId: user.id, expiresAt } });

  const opts = sessionCookieOptions(expiresAt);
  const response = NextResponse.redirect(new URL("/dashboard", appUrl));
  response.cookies.set(SESSION_COOKIE_NAME(), session.token, {
    httpOnly: opts.httpOnly,
    secure:   opts.secure,
    sameSite: opts.sameSite,
    expires:  expiresAt,
    path:     "/",
  });
  response.cookies.set("aowp_org", targetOrgSlug, {
    httpOnly: true,
    secure:   process.env.NODE_ENV === "production",
    sameSite: "lax",
    expires:  expiresAt,
    path:     "/",
  });
  response.cookies.delete("sso_state");
  response.cookies.delete("sso_code_verifier");
  response.cookies.delete("sso_org");
  response.cookies.delete("sso_provider");
  return response;
}

import { NextRequest, NextResponse } from "next/server";
import { Google, MicrosoftEntraId, generateState, generateCodeVerifier } from "arctic";
import { prisma } from "@/lib/db/client";

const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

// Clean callback URL — no query params so it can be registered in Google/Microsoft without issues
const CALLBACK_URL = `${appUrl}/api/auth/sso/callback`;

export async function GET(req: NextRequest, { params }: { params: Promise<{ provider: string }> }) {
  const { provider } = await params;
  const orgSlug = req.nextUrl.searchParams.get("org") ?? "";

  if (!orgSlug) {
    return NextResponse.redirect(new URL("/login?error=org_required", appUrl));
  }

  const ssoConfig = await prisma.sSOConfig.findFirst({
    where: { organization: { slug: orgSlug }, provider, isActive: true },
  });

  if (!ssoConfig) {
    return NextResponse.redirect(new URL("/login?error=sso_not_configured", appUrl));
  }

  const state = generateState();
  const codeVerifier = generateCodeVerifier();
  let authUrl: URL;

  if (provider === "google") {
    const google = new Google(ssoConfig.clientId, ssoConfig.clientSecret, CALLBACK_URL);
    authUrl = google.createAuthorizationURL(state, codeVerifier, ["openid", "email", "profile"]);
  } else if (provider === "microsoft") {
    const ms = new MicrosoftEntraId(
      ssoConfig.tenantId ?? "common",
      ssoConfig.clientId,
      ssoConfig.clientSecret,
      CALLBACK_URL,
    );
    authUrl = ms.createAuthorizationURL(state, codeVerifier, ["openid", "email", "profile"]);
  } else {
    return NextResponse.redirect(new URL("/login?error=unsupported_provider", appUrl));
  }

  const response = NextResponse.redirect(authUrl);
  response.cookies.set("sso_state",          state,        { httpOnly: true, maxAge: 300, path: "/" });
  response.cookies.set("sso_code_verifier",   codeVerifier, { httpOnly: true, maxAge: 300, path: "/" });
  response.cookies.set("sso_org",             orgSlug,      { httpOnly: true, maxAge: 300, path: "/" });
  response.cookies.set("sso_provider",        provider,     { httpOnly: true, maxAge: 300, path: "/" });
  return response;
}

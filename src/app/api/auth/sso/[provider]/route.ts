import { NextRequest, NextResponse } from "next/server";
import { Google, MicrosoftEntraId, generateState, generateCodeVerifier } from "arctic";
import { prisma } from "@/lib/db/client";

const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
const CALLBACK_URL = `${appUrl}/api/auth/sso/callback`;

export async function GET(req: NextRequest, { params }: { params: Promise<{ provider: string }> }) {
  const { provider } = await params;
  const orgSlug = req.nextUrl.searchParams.get("org") ?? "";

  let clientId: string;
  let clientSecret: string;
  let tenantId: string | null = null;

  if (orgSlug) {
    const ssoConfig = await prisma.sSOConfig.findFirst({
      where: { organization: { slug: orgSlug }, provider, isActive: true },
    });
    if (!ssoConfig) {
      return NextResponse.redirect(new URL("/login?error=sso_not_configured", appUrl));
    }
    clientId = ssoConfig.clientId;
    clientSecret = ssoConfig.clientSecret;
    tenantId = ssoConfig.tenantId;
  } else {
    // Platform-level credentials — used by the "Continue with Google" button
    if (provider !== "google") {
      return NextResponse.redirect(new URL("/login?error=unsupported_provider", appUrl));
    }
    clientId = process.env.GOOGLE_CLIENT_ID ?? "";
    clientSecret = process.env.GOOGLE_CLIENT_SECRET ?? "";
    if (!clientId || !clientSecret) {
      return NextResponse.redirect(new URL("/login?error=sso_not_configured", appUrl));
    }
  }

  const state = generateState();
  const codeVerifier = generateCodeVerifier();
  let authUrl: URL;

  if (provider === "google") {
    const google = new Google(clientId, clientSecret, CALLBACK_URL);
    authUrl = google.createAuthorizationURL(state, codeVerifier, ["openid", "email", "profile"]);
  } else if (provider === "microsoft") {
    const ms = new MicrosoftEntraId(
      tenantId ?? "common",
      clientId,
      clientSecret,
      CALLBACK_URL,
    );
    authUrl = ms.createAuthorizationURL(state, codeVerifier, ["openid", "email", "profile"]);
  } else {
    return NextResponse.redirect(new URL("/login?error=unsupported_provider", appUrl));
  }

  const response = NextResponse.redirect(authUrl);
  response.cookies.set("sso_state",        state,        { httpOnly: true, maxAge: 300, path: "/" });
  response.cookies.set("sso_code_verifier", codeVerifier, { httpOnly: true, maxAge: 300, path: "/" });
  response.cookies.set("sso_org",           orgSlug,      { httpOnly: true, maxAge: 300, path: "/" });
  response.cookies.set("sso_provider",      provider,     { httpOnly: true, maxAge: 300, path: "/" });
  return response;
}

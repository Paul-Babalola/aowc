import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { issueOtp } from "@/lib/auth/otp";
import { sendOtpEmail } from "@/lib/email/send";
import { prisma } from "@/lib/db/client";

const schema = z.object({
  email: z.string().email(),
});

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid email" }, { status: 400 });
  }

  const { email } = parsed.data;

  // Check if the email domain has an SSO config — if so, redirect instead of issuing an OTP
  const domain = email.split("@")[1]?.toLowerCase();
  if (domain) {
    const ssoConfig = await prisma.sSOConfig.findFirst({
      where: { domain, isActive: true },
      include: { organization: { select: { slug: true } } },
    });
    if (ssoConfig) {
      return NextResponse.json({
        sso: true,
        redirectUrl: `/api/auth/sso/${ssoConfig.provider}?org=${ssoConfig.organization.slug}`,
      });
    }
  }

  try {
    const otp = await issueOtp(email, req.headers.get("x-forwarded-for") ?? undefined);

    const smtpConfigured = !!(process.env.SMTP_HOST && process.env.SMTP_PASS && process.env.SMTP_PASS !== "your-api-key");
    if (smtpConfigured) {
      await sendOtpEmail(email, otp);
    } else {
      console.log(`\n[DEV] OTP for ${email}: ${otp}\n`);
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof Error && err.message === "TOO_MANY_REQUESTS") {
      return NextResponse.json({ error: "Too many requests. Try again later." }, { status: 429 });
    }
    console.error("[send-otp]", err);
    return NextResponse.json({ error: "Failed to send code" }, { status: 500 });
  }
}

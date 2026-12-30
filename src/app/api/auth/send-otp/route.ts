import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { issueOtp } from "@/lib/auth/otp";
import { sendOtpEmail } from "@/lib/email/send";

const schema = z.object({
  email: z.string().email(),
});

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid email" }, { status: 400 });
  }

  try {
    const otp = await issueOtp(parsed.data.email, req.headers.get("x-forwarded-for") ?? undefined);
    await sendOtpEmail(parsed.data.email, otp);
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof Error && err.message === "TOO_MANY_REQUESTS") {
      return NextResponse.json({ error: "Too many requests. Try again later." }, { status: 429 });
    }
    console.error("[send-otp]", err);
    return NextResponse.json({ error: "Failed to send code" }, { status: 500 });
  }
}

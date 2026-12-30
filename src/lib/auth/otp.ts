import crypto from "crypto";
import { prisma } from "@/lib/db/client";

const OTP_LENGTH = 6;
const OTP_TTL_MINUTES = 10;
const MAX_ATTEMPTS_PER_EMAIL_PER_HOUR = 5;

function generateOtp(): string {
  // Allow a fixed dev OTP via env so demos and seeds are predictable
  if (process.env.NODE_ENV !== "production" && process.env.DEV_OTP) {
    return process.env.DEV_OTP;
  }
  return crypto.randomInt(0, 10 ** OTP_LENGTH).toString().padStart(OTP_LENGTH, "0");
}

export async function issueOtp(email: string, ipAddress?: string): Promise<string> {
  const normalizedEmail = email.toLowerCase().trim();

  // Rate-limit: max 5 OTPs per email per hour
  const hourAgo = new Date(Date.now() - 60 * 60 * 1000);
  const recentCount = await prisma.otpToken.count({
    where: {
      user: { email: normalizedEmail },
      createdAt: { gte: hourAgo },
    },
  });

  if (recentCount >= MAX_ATTEMPTS_PER_EMAIL_PER_HOUR) {
    throw new Error("TOO_MANY_REQUESTS");
  }

  const user = await prisma.user.upsert({
    where: { email: normalizedEmail },
    create: { email: normalizedEmail },
    update: {},
  });

  // Remove all previous tokens for this user so a re-issued code can reuse the same value
  await prisma.otpToken.deleteMany({ where: { userId: user.id } });

  const token = generateOtp();
  const expiresAt = new Date(Date.now() + OTP_TTL_MINUTES * 60 * 1000);

  await prisma.otpToken.create({
    data: { userId: user.id, token, expiresAt, ipAddress },
  });

  return token;
}

export async function verifyOtp(email: string, token: string): Promise<string | null> {
  const normalizedEmail = email.toLowerCase().trim();

  const record = await prisma.otpToken.findFirst({
    where: {
      token,
      usedAt: null,
      expiresAt: { gt: new Date() },
      user: { email: normalizedEmail },
    },
    include: { user: true },
  });

  if (!record) return null;

  await prisma.otpToken.update({
    where: { id: record.id },
    data: { usedAt: new Date() },
  });

  return record.userId;
}

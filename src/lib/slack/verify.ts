import { createHmac, timingSafeEqual } from "crypto";

export function verifySlackSignature(
  signingSecret: string,
  timestamp: string,
  body: string,
  signature: string,
): boolean {
  const fiveMinutes = 5 * 60 * 1000;
  if (Math.abs(Date.now() - parseInt(timestamp) * 1000) > fiveMinutes) return false;
  const baseStr = `v0:${timestamp}:${body}`;
  const hmac = createHmac("sha256", signingSecret).update(baseStr).digest("hex");
  const expected = Buffer.from(`v0=${hmac}`, "utf8");
  const received = Buffer.from(signature, "utf8");
  if (expected.length !== received.length) return false;
  return timingSafeEqual(expected, received);
}

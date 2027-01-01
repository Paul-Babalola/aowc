import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";

export async function GET() {
  const start = Date.now();
  let dbStatus: "ok" | "error" = "ok";

  try {
    await prisma.$queryRaw`SELECT 1`;
  } catch {
    dbStatus = "error";
  }

  const latencyMs = Date.now() - start;
  const status = dbStatus === "ok" ? "ok" : "degraded";

  return NextResponse.json(
    { status, db: dbStatus, latencyMs, timestamp: new Date().toISOString() },
    { status: status === "ok" ? 200 : 503 },
  );
}

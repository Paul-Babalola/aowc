import { NextResponse } from "next/server";
import { processDueReportSchedules } from "@/lib/scheduler/report-scheduler";

export async function GET(req: Request) {
  const authHeader = req.headers.get("authorization");
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const result = await processDueReportSchedules();
  return NextResponse.json(result);
}

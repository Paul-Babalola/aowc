import { NextRequest, NextResponse } from "next/server";
import { verifySlackSignature } from "@/lib/slack/verify";
import { handleTaskCommand, handleBlockerCommand, handleStatusCommand } from "@/lib/slack/commands";

export async function POST(req: NextRequest) {
  const signingSecret = process.env.SLACK_SIGNING_SECRET;
  if (!signingSecret) {
    return NextResponse.json({ error: "Slack not configured" }, { status: 503 });
  }

  const rawBody = await req.text();
  const timestamp = req.headers.get("x-slack-request-timestamp") ?? "";
  const signature = req.headers.get("x-slack-signature") ?? "";

  if (!verifySlackSignature(signingSecret, timestamp, rawBody, signature)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  const params = new URLSearchParams(rawBody);
  const payload = {
    command: params.get("command") ?? "",
    text: params.get("text") ?? "",
    user_id: params.get("user_id") ?? "",
    user_name: params.get("user_name") ?? "",
    user_email: params.get("user_email") ?? undefined,
    team_id: params.get("team_id") ?? "",
  };

  let result;
  switch (payload.command) {
    case "/aowp-task":
      result = await handleTaskCommand(payload);
      break;
    case "/aowp-blocker":
      result = await handleBlockerCommand(payload);
      break;
    case "/aowp-status":
      result = await handleStatusCommand(payload);
      break;
    default:
      result = { response_type: "ephemeral", text: `Unknown command: ${payload.command}` };
  }

  return NextResponse.json(result);
}

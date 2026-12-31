"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ExternalLink } from "lucide-react";

export default function SlackSettingsPage() {
  const [configured, setConfigured] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const [webhookUrl, setWebhookUrl] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/settings/slack")
      .then((r) => r.json())
      .then((d) => { setConfigured(d.configured); setPreview(d.preview); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  async function save() {
    setError(null);
    setSuccess(null);
    if (webhookUrl && !webhookUrl.startsWith("https://hooks.slack.com/")) {
      setError("URL must be a Slack incoming webhook (https://hooks.slack.com/…)");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/settings/slack", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ webhookUrl: webhookUrl || null }),
      });
      if (!res.ok) {
        setError("Failed to save");
      } else {
        setSuccess(webhookUrl ? "Slack webhook saved." : "Slack integration removed.");
        setConfigured(!!webhookUrl);
        setPreview(webhookUrl ? webhookUrl.slice(0, 30) + "…" : null);
        setWebhookUrl("");
      }
    } finally {
      setSaving(false);
    }
  }

  async function testWebhook() {
    const url = webhookUrl || null;
    if (!url) return;
    setTesting(true);
    setError(null);
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: "✅ AOWP test notification — your Slack integration is working!" }),
      });
      setSuccess(res.ok ? "Test message sent to Slack!" : "Webhook returned an error.");
    } catch {
      setError("Could not reach the webhook URL.");
    } finally {
      setTesting(false);
    }
  }

  if (loading) return <div className="h-40 rounded-xl bg-[var(--surface-bg)] animate-pulse" />;

  const SLASH_COMMANDS = [
    { cmd: "/aowp-task", desc: "Create a task: /aowp-task Fix the login bug" },
    { cmd: "/aowp-blocker", desc: "Report a blocker: /aowp-blocker Waiting on API access" },
    { cmd: "/aowp-status", desc: "Get org status summary: /aowp-status" },
  ];

  return (
    <div className="space-y-5 max-w-xl">
      <div>
        <h2 className="text-base font-semibold" style={{ color: "var(--text-primary)" }}>Slack Integration</h2>
        <p className="text-sm mt-0.5" style={{ color: "var(--text-muted)" }}>
          Receive AOWP notifications in a Slack channel using an incoming webhook.
        </p>
      </div>

      <div className="rounded-xl border p-5 space-y-4" style={{ background: "var(--surface-card)", borderColor: "var(--border)" }}>
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium" style={{ color: "var(--text-primary)" }}>Status</span>
          <span className="text-sm" style={{ color: configured ? "var(--status-success)" : "var(--text-muted)" }}>
            {configured ? `Connected — ${preview}` : "Not configured"}
          </span>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-medium" style={{ color: "var(--text-secondary)" }}>
            Webhook URL
          </label>
          <Input
            type="url"
            value={webhookUrl}
            onChange={(e) => setWebhookUrl(e.target.value)}
            placeholder="https://hooks.slack.com/services/…"
          />
          <p className="text-xs" style={{ color: "var(--text-muted)" }}>
            Create one at{" "}
            <a
              href="https://api.slack.com/messaging/webhooks"
              target="_blank"
              rel="noopener noreferrer"
              className="underline"
              style={{ color: "var(--brand-primary)" }}
            >
              api.slack.com/messaging/webhooks
              <ExternalLink className="h-3 w-3 inline ml-0.5" />
            </a>
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button size="sm" onClick={save} disabled={saving}>
            {saving ? "Saving…" : "Save"}
          </Button>
          <Button variant="outline" size="sm" onClick={testWebhook} disabled={testing || !webhookUrl}>
            {testing ? "Sending…" : "Test"}
          </Button>
          {configured && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => { setWebhookUrl(""); save(); }}
              style={{ color: "var(--status-danger)" }}
            >
              Remove
            </Button>
          )}
        </div>

        {success && <p className="text-sm" style={{ color: "var(--status-success)" }}>{success}</p>}
        {error && <p className="text-sm" style={{ color: "var(--status-danger)" }}>{error}</p>}
      </div>

      {/* Slash Commands */}
      <div>
        <h2 className="text-base font-semibold" style={{ color: "var(--text-primary)" }}>Slash Commands</h2>
        <p className="text-sm mt-0.5" style={{ color: "var(--text-muted)" }}>
          Register these slash commands in your Slack App to interact with AOWP from Slack.
        </p>
      </div>

      <div className="rounded-xl border p-5 space-y-4" style={{ background: "var(--surface-card)", borderColor: "var(--border)" }}>
        <div className="space-y-3">
          {SLASH_COMMANDS.map(({ cmd, desc }) => (
            <div key={cmd} className="flex items-start gap-3">
              <code
                className="shrink-0 rounded px-2 py-0.5 text-xs font-mono"
                style={{ background: "var(--surface-bg)", color: "var(--brand-primary)" }}
              >
                {cmd}
              </code>
              <span className="text-sm" style={{ color: "var(--text-secondary)" }}>{desc}</span>
            </div>
          ))}
        </div>

        <div className="rounded-lg p-3 space-y-1.5" style={{ background: "var(--surface-bg)" }}>
          <p className="text-xs font-medium" style={{ color: "var(--text-primary)" }}>Setup Instructions</p>
          <ol className="text-xs space-y-1 list-decimal list-inside" style={{ color: "var(--text-muted)" }}>
            <li>Go to <span style={{ color: "var(--brand-primary)" }}>api.slack.com/apps</span> → your app → Slash Commands</li>
            <li>Add each command above with Request URL: <code className="font-mono">https://your-domain.com/api/slack/commands</code></li>
            <li>Set <code className="font-mono">SLACK_SIGNING_SECRET</code> env var to your app&apos;s signing secret (Basic Information page)</li>
            <li>Reinstall the app to your workspace after saving</li>
          </ol>
        </div>
      </div>
    </div>
  );
}

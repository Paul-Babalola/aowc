"use client";

import { useState } from "react";
import { GitBranch, Ticket, MessageSquare, HardDrive, CheckCircle2, Circle, Copy } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

interface Integration {
  id?: string;
  provider: string;
  isActive?: boolean;
  config?: Record<string, unknown>;
}

interface IntegrationDef {
  key: string;
  name: string;
  description: string;
  icon: React.ReactNode;
  comingSoon: boolean;
}

const INTEGRATIONS: IntegrationDef[] = [
  {
    key: "github",
    name: "GitHub",
    description: "Link commits and PRs to tasks",
    icon: <GitBranch className="h-5 w-5" />,
    comingSoon: false,
  },
  {
    key: "gitlab",
    name: "GitLab",
    description: "Link commits and merge requests to tasks",
    icon: <GitBranch className="h-5 w-5" />,
    comingSoon: false,
  },
  {
    key: "jira",
    name: "Jira",
    description: "Sync issues and tasks bidirectionally",
    icon: <Ticket className="h-5 w-5" />,
    comingSoon: false,
  },
  {
    key: "teams",
    name: "Microsoft Teams",
    description: "Post notifications to Teams channels",
    icon: <MessageSquare className="h-5 w-5" />,
    comingSoon: false,
  },
  {
    key: "drive",
    name: "Google Drive",
    description: "Attach Drive files to projects and tasks",
    icon: <HardDrive className="h-5 w-5" />,
    comingSoon: true,
  },
];

function WebhookInfo({ path, instructions }: { path: string; instructions: React.ReactNode }) {
  const origin = typeof window !== "undefined" ? window.location.origin : "https://your-domain.com";
  const url = `${origin}${path}`;
  return (
    <div className="mt-3 rounded-md bg-[var(--surface-bg)] border border-[var(--border)] p-3 space-y-2 text-xs">
      <p className="font-medium text-[var(--text-secondary)]">Webhook configuration</p>
      <div className="flex items-center gap-1.5">
        <code className="flex-1 truncate font-mono text-[11px] text-[var(--text-muted)] bg-white border border-[var(--border)] px-2 py-1 rounded">
          {url}
        </code>
        <button
          onClick={() => void navigator.clipboard.writeText(url)}
          className="p-1 rounded hover:bg-[var(--border)] transition-colors"
          title="Copy URL"
        >
          <Copy className="h-3 w-3 text-[var(--text-muted)]" />
        </button>
      </div>
      <p className="text-[var(--text-muted)] leading-relaxed">{instructions}</p>
    </div>
  );
}

export function IntegrationsList({ initialIntegrations }: { initialIntegrations: Integration[] }) {
  const [integrations, setIntegrations] = useState<Integration[]>(initialIntegrations);
  const [saving, setSaving] = useState<string | null>(null);

  function getIntegration(key: string) {
    return integrations.find((i) => i.provider === key);
  }

  async function toggleIntegration(key: string, currentlyActive: boolean) {
    setSaving(key);
    try {
      const existing = getIntegration(key);
      const res = await fetch("/api/settings/integrations", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: key,
          config: existing?.config ?? {},
          isActive: !currentlyActive,
        }),
      });
      if (res.ok) {
        const updated = await res.json();
        setIntegrations((prev) => {
          const idx = prev.findIndex((i) => i.provider === key);
          if (idx >= 0) return prev.map((i, j) => (j === idx ? updated : i));
          return [...prev, updated];
        });
      }
    } finally {
      setSaving(null);
    }
  }

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {INTEGRATIONS.map((def) => {
        const existing = getIntegration(def.key);
        const isConnected = existing?.isActive === true;
        const isSaving = saving === def.key;

        return (
          <Card key={def.key}>
            <CardContent className="pt-5 pb-5">
              <div className="flex items-start justify-between gap-3">
                <div
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg"
                  style={{ background: "var(--surface-bg)", color: "var(--text-secondary)" }}
                >
                  {def.icon}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>{def.name}</span>
                    {def.comingSoon ? (
                      <Badge variant="muted">Coming soon</Badge>
                    ) : isConnected ? (
                      <Badge variant="success">
                        <CheckCircle2 className="h-3 w-3 mr-0.5" />
                        Connected
                      </Badge>
                    ) : (
                      <Badge variant="outline">
                        <Circle className="h-3 w-3 mr-0.5" />
                        Not configured
                      </Badge>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs" style={{ color: "var(--text-muted)" }}>{def.description}</p>
                </div>
              </div>
              {def.key === "github" && isConnected && (
                <WebhookInfo
                  path="/api/integrations/github/webhook"
                  instructions={<>Add this URL to your GitHub repo → <strong>Settings → Webhooks</strong>. Content type: <code>application/json</code>. Events: <strong>push, pull_request, issues</strong>. Reference tasks with <code>#taskId</code>.</>}
                />
              )}
              {def.key === "gitlab" && isConnected && (
                <WebhookInfo
                  path="/api/integrations/gitlab/webhook"
                  instructions={<>Add this URL in GitLab → <strong>Settings → Webhooks</strong>. Set a secret token and add it to your integration config. Send events: <strong>Push, Merge requests, Issues</strong>.</>}
                />
              )}
              {def.key === "jira" && isConnected && (
                <WebhookInfo
                  path="/api/integrations/jira/webhook"
                  instructions={<>Add this URL in Jira → <strong>Settings → System → WebHooks</strong>. Set a custom request header <code>X-Jira-Token: YOUR_SECRET</code> matching your integration config. Events: <strong>jira:issue_created, jira:issue_updated</strong>.</>}
                />
              )}
              {def.key === "teams" && isConnected && (
                <div className="mt-3 rounded-md bg-[var(--surface-bg)] border border-[var(--border)] p-3 text-xs text-[var(--text-muted)] leading-relaxed">
                  Configure your Teams <strong>Incoming Webhook URL</strong> in your integration settings. AOWP will send notifications directly to your Teams channel when events occur.
                </div>
              )}
              <div className="mt-4">
                {def.comingSoon ? (
                  <Button variant="outline" size="sm" disabled className="w-full">
                    Coming soon
                  </Button>
                ) : isConnected ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="w-full"
                    disabled={isSaving}
                    onClick={() => toggleIntegration(def.key, true)}
                    style={{ color: "var(--status-danger)" }}
                  >
                    {isSaving ? "Updating…" : "Disconnect"}
                  </Button>
                ) : (
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full"
                    disabled={isSaving}
                    onClick={() => toggleIntegration(def.key, false)}
                  >
                    {isSaving ? "Connecting…" : "Connect"}
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}

"use client";

import { useState, useEffect } from "react";
import { Save, Trash2, Eye, EyeOff, Copy, Check, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface SSOFormData {
  provider: "google" | "microsoft";
  clientId: string;
  clientSecret: string;
  tenantId: string;
  domain: string;
  isActive: boolean;
}

function CopyField({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);
  function copy() {
    navigator.clipboard.writeText(value);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }
  return (
    <div>
      <p className="font-medium mb-1.5 text-sm" style={{ color: "var(--text-primary)" }}>{label}</p>
      <div className="flex items-center gap-2">
        <code
          className="flex-1 block rounded-md px-3 py-2 text-xs font-mono break-all"
          style={{ background: "var(--surface-bg)", color: "var(--text-primary)", border: "1px solid var(--border)" }}
        >
          {value}
        </code>
        <button
          type="button"
          onClick={copy}
          className="shrink-0 p-2 rounded-md hover:bg-[var(--surface-bg)] transition-colors"
          title="Copy"
        >
          {copied ? <Check className="h-4 w-4 text-green-600" /> : <Copy className="h-4 w-4 text-[var(--text-muted)]" />}
        </button>
      </div>
    </div>
  );
}

const GOOGLE_CONSOLE_URL = "https://console.cloud.google.com/apis/credentials";
const AZURE_PORTAL_URL   = "https://portal.azure.com/#view/Microsoft_AAD_RegisteredApps/ApplicationsListBlade";

export function SSOConfigForm({ orgSlug }: { orgSlug: string }) {
  const appUrl = typeof window !== "undefined" ? window.location.origin : "";
  const callbackUrl = `${appUrl}/api/auth/sso/callback`;

  const [data, setData] = useState<SSOFormData>({
    provider: "google",
    clientId: "",
    clientSecret: "",
    tenantId: "",
    domain: "",
    isActive: true,
  });
  const [showSecret, setShowSecret] = useState(false);
  const [saving, setSaving]   = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [message, setMessage] = useState("");
  const [hasExisting, setHasExisting] = useState(false);

  useEffect(() => {
    fetch("/api/settings/sso")
      .then((r) => r.json())
      .then((cfg) => {
        if (cfg) {
          setHasExisting(true);
          setData((prev) => ({
            ...prev,
            provider: cfg.provider as "google" | "microsoft",
            clientId: cfg.clientId ?? "",
            tenantId: cfg.tenantId ?? "",
            domain: cfg.domain ?? "",
            isActive: cfg.isActive ?? true,
          }));
        }
      })
      .catch(() => {});
  }, []);

  async function handleSave() {
    setSaving(true);
    setMessage("");
    try {
      const res = await fetch("/api/settings/sso", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: data.provider,
          clientId: data.clientId,
          clientSecret: data.clientSecret,
          tenantId: data.tenantId || null,
          domain: data.domain || null,
          isActive: data.isActive,
        }),
      });
      if (!res.ok) throw new Error("Failed to save");
      setHasExisting(true);
      setMessage("SSO configuration saved.");
    } catch {
      setMessage("Error saving configuration.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!confirm("Remove SSO configuration? Users will no longer be able to sign in via SSO.")) return;
    setDeleting(true);
    try {
      await fetch("/api/settings/sso", { method: "DELETE" });
      setHasExisting(false);
      setData({ provider: "google", clientId: "", clientSecret: "", tenantId: "", domain: "", isActive: true });
      setMessage("SSO configuration removed.");
    } catch {
      setMessage("Error removing configuration.");
    } finally {
      setDeleting(false);
    }
  }

  const isGoogle    = data.provider === "google";
  const consoleUrl  = isGoogle ? GOOGLE_CONSOLE_URL : AZURE_PORTAL_URL;
  const consoleName = isGoogle ? "Google Cloud Console" : "Azure Portal";

  const steps = isGoogle
    ? [
        "Go to Google Cloud Console → APIs & Services → Credentials",
        "Click Create Credentials → OAuth client ID → Web application",
        'Under "Authorised redirect URIs" add the callback URL below',
        "Copy the Client ID and Client Secret into the fields above",
        'Set Allowed email domain to your org domain (e.g. payaza.africa)',
      ]
    : [
        "Go to Azure Portal → App registrations → New registration",
        'Under "Redirect URIs" add the callback URL below (type: Web)',
        "After creating, go to Certificates & secrets → New client secret",
        "Copy the Application (client) ID and the secret value above",
        "Copy your Directory (tenant) ID into the Tenant ID field",
        'Set Allowed email domain to your org domain (e.g. payaza.africa)',
      ];

  return (
    <div className="space-y-6">
      {/* Step-by-step guide */}
      <Card>
        <CardHeader>
          <CardTitle>Setup Guide</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium" style={{ color: "var(--text-secondary)" }}>Provider</span>
            <div className="flex gap-2 ml-2">
              {(["google", "microsoft"] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setData((d) => ({ ...d, provider: p }))}
                  className="px-3 py-1 rounded-full text-sm font-medium border transition-colors"
                  style={{
                    borderColor: data.provider === p ? "var(--brand-primary)" : "var(--border)",
                    background:  data.provider === p ? "var(--brand-primary)" : "transparent",
                    color:       data.provider === p ? "#fff" : "var(--text-primary)",
                  }}
                >
                  {p === "google" ? "Google Workspace" : "Microsoft / Azure AD"}
                </button>
              ))}
            </div>
          </div>

          <ol className="space-y-2 mt-2">
            {steps.map((step, i) => (
              <li key={i} className="flex gap-3 text-sm" style={{ color: "var(--text-secondary)" }}>
                <span
                  className="shrink-0 h-5 w-5 rounded-full flex items-center justify-center text-xs font-bold"
                  style={{ background: "var(--brand-primary)", color: "#fff" }}
                >
                  {i + 1}
                </span>
                {step}
              </li>
            ))}
          </ol>

          <a
            href={consoleUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-sm font-medium mt-1"
            style={{ color: "var(--brand-primary)" }}
          >
            Open {consoleName}
            <ExternalLink className="h-3.5 w-3.5" />
          </a>

          <div className="pt-2 border-t" style={{ borderColor: "var(--border)" }}>
            <CopyField
              label="Callback URL — paste this into your OAuth app (no special characters to worry about)"
              value={callbackUrl}
            />
          </div>
        </CardContent>
      </Card>

      {/* Config form */}
      <Card>
        <CardHeader>
          <CardTitle>Credentials</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1.5" style={{ color: "var(--text-secondary)" }}>
              Client ID
            </label>
            <Input
              value={data.clientId}
              onChange={(e) => setData((d) => ({ ...d, clientId: e.target.value }))}
              placeholder="Paste your OAuth Client ID"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1.5" style={{ color: "var(--text-secondary)" }}>
              Client Secret
            </label>
            <div className="relative">
              <Input
                type={showSecret ? "text" : "password"}
                value={data.clientSecret}
                onChange={(e) => setData((d) => ({ ...d, clientSecret: e.target.value }))}
                placeholder={hasExisting ? "Leave blank to keep existing secret" : "Paste your OAuth Client Secret"}
                className="pr-9"
              />
              <button
                type="button"
                onClick={() => setShowSecret((s) => !s)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                {showSecret ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {!isGoogle && (
            <div>
              <label className="block text-sm font-medium mb-1.5" style={{ color: "var(--text-secondary)" }}>
                Azure Tenant ID{" "}
                <span className="font-normal text-[var(--text-muted)]">(leave blank for multi-tenant)</span>
              </label>
              <Input
                value={data.tenantId}
                onChange={(e) => setData((d) => ({ ...d, tenantId: e.target.value }))}
                placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
              />
            </div>
          )}

          <div>
            <label className="block text-sm font-medium mb-1.5" style={{ color: "var(--text-secondary)" }}>
              Allowed email domain
            </label>
            <Input
              value={data.domain}
              onChange={(e) => setData((d) => ({ ...d, domain: e.target.value }))}
              placeholder="payaza.africa"
            />
            <p className="mt-1 text-xs" style={{ color: "var(--text-muted)" }}>
              Users with this email domain will be redirected to SSO automatically on the login page — no OTP needed.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <input
              id="isActive"
              type="checkbox"
              checked={data.isActive}
              onChange={(e) => setData((d) => ({ ...d, isActive: e.target.checked }))}
              className="h-4 w-4 rounded border"
            />
            <label htmlFor="isActive" className="text-sm" style={{ color: "var(--text-primary)" }}>
              SSO enabled
            </label>
          </div>

          {message && (
            <p
              className="text-sm"
              style={{ color: message.startsWith("Error") ? "var(--status-danger)" : "var(--status-success)" }}
            >
              {message}
            </p>
          )}

          <div className="flex gap-2 pt-2">
            <Button onClick={handleSave} disabled={saving} className="gap-1.5">
              <Save className="h-4 w-4" />
              {saving ? "Saving…" : "Save configuration"}
            </Button>
            {hasExisting && (
              <Button
                variant="ghost"
                onClick={handleDelete}
                disabled={deleting}
                className="gap-1.5 text-[var(--status-danger)]"
              >
                <Trash2 className="h-4 w-4" />
                {deleting ? "Removing…" : "Remove"}
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {hasExisting && (
        <Card>
          <CardHeader>
            <CardTitle>Test your SSO</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm" style={{ color: "var(--text-secondary)" }}>
            <p>Open this URL in an incognito window to test the full SSO flow:</p>
            <CopyField
              label="SSO test URL"
              value={`${appUrl}/api/auth/sso/${data.provider}?org=${orgSlug}`}
            />
            <p className="text-xs" style={{ color: "var(--text-muted)" }}>
              Or simply enter a <strong>{data.domain || "matching domain"}</strong> email on the login page — it will redirect automatically.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

"use client";

import { useState, useEffect } from "react";
import { Save, Trash2, Eye, EyeOff } from "lucide-react";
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

export function SSOConfigForm({ orgSlug }: { orgSlug: string }) {
  const appUrl = typeof window !== "undefined" ? window.location.origin : "";
  const [data, setData] = useState<SSOFormData>({
    provider: "google",
    clientId: "",
    clientSecret: "",
    tenantId: "",
    domain: "",
    isActive: true,
  });
  const [showSecret, setShowSecret] = useState(false);
  const [saving, setSaving] = useState(false);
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

  const callbackUrl = `${appUrl}/api/auth/sso/callback`;
  const initiationUrl = `${appUrl}/api/auth/sso/${data.provider}?org=${orgSlug}`;

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>SSO Provider</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1.5" style={{ color: "var(--text-secondary)" }}>
              Provider
            </label>
            <select
              value={data.provider}
              onChange={(e) => setData((d) => ({ ...d, provider: e.target.value as "google" | "microsoft" }))}
              className="w-full h-9 rounded-md border px-3 text-sm bg-white"
              style={{ borderColor: "var(--border)", color: "var(--text-primary)" }}
            >
              <option value="google">Google Workspace</option>
              <option value="microsoft">Microsoft Entra ID (Azure AD)</option>
            </select>
          </div>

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
                placeholder={hasExisting ? "••••••••  (leave blank to keep existing)" : "Paste your OAuth Client Secret"}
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

          {data.provider === "microsoft" && (
            <div>
              <label className="block text-sm font-medium mb-1.5" style={{ color: "var(--text-secondary)" }}>
                Azure Tenant ID <span className="font-normal text-[var(--text-muted)]">(optional — leave blank for multi-tenant)</span>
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
              Allowed email domain <span className="font-normal text-[var(--text-muted)]">(optional)</span>
            </label>
            <Input
              value={data.domain}
              onChange={(e) => setData((d) => ({ ...d, domain: e.target.value }))}
              placeholder="acme.com"
            />
            <p className="mt-1 text-xs" style={{ color: "var(--text-muted)" }}>
              If set, only emails from this domain will be allowed to sign in via SSO.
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
            <p className="text-sm" style={{ color: message.startsWith("Error") ? "var(--status-danger)" : "var(--status-success)" }}>
              {message}
            </p>
          )}

          <div className="flex gap-2 pt-2">
            <Button onClick={handleSave} disabled={saving} className="gap-1.5">
              <Save className="h-4 w-4" />
              {saving ? "Saving…" : "Save configuration"}
            </Button>
            {hasExisting && (
              <Button variant="ghost" onClick={handleDelete} disabled={deleting} className="gap-1.5 text-[var(--status-danger)]">
                <Trash2 className="h-4 w-4" />
                {deleting ? "Removing…" : "Remove"}
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>OAuth App Setup</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-sm">
          <p style={{ color: "var(--text-secondary)" }}>
            Register these URLs in your {data.provider === "google" ? "Google Cloud Console" : "Azure AD app"} OAuth application:
          </p>
          <div>
            <p className="font-medium mb-1" style={{ color: "var(--text-primary)" }}>Authorized redirect URI / Callback URL</p>
            <code
              className="block rounded-md px-3 py-2 text-xs font-mono break-all"
              style={{ background: "var(--surface-bg)", color: "var(--text-primary)", border: "1px solid var(--border)" }}
            >
              {callbackUrl}
            </code>
          </div>
          <div>
            <p className="font-medium mb-1" style={{ color: "var(--text-primary)" }}>SSO initiation URL (share with users)</p>
            <code
              className="block rounded-md px-3 py-2 text-xs font-mono break-all"
              style={{ background: "var(--surface-bg)", color: "var(--text-primary)", border: "1px solid var(--border)" }}
            >
              {initiationUrl}
            </code>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

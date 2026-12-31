"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface InvitationInfo {
  email: string;
  organization: { name: string; slug: string };
  positionTitle: string | null;
  expiresAt: string;
}

export default function InvitationPage() {
  const { token } = useParams<{ token: string }>();
  const router = useRouter();
  const [info, setInfo] = useState<InvitationInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [accepting, setAccepting] = useState(false);

  useEffect(() => {
    fetch(`/api/invitations/${token}`)
      .then(async (res) => {
        if (!res.ok) {
          const data = await res.json();
          setError(data.error ?? "Invalid invitation");
        } else {
          setInfo(await res.json());
        }
      })
      .catch(() => setError("Failed to load invitation"));
  }, [token]);

  async function handleAccept() {
    setAccepting(true);
    const res = await fetch(`/api/invitations/${token}`, { method: "POST" });
    const data = await res.json();
    if (res.ok) {
      router.push("/dashboard");
    } else if (res.status === 401) {
      // Not logged in — redirect to login with return URL
      router.push(`/login?from=/invitations/${token}`);
    } else {
      setError(data.error ?? "Failed to accept invitation");
      setAccepting(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[var(--surface-bg)] p-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>Organization Invitation</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {error ? (
            <div className="space-y-3">
              <p className="text-sm" style={{ color: "var(--status-danger)" }}>
                {error}
              </p>
              <Button variant="outline" onClick={() => router.push("/login")}>
                Go to login
              </Button>
            </div>
          ) : !info ? (
            <div className="h-20 rounded-lg animate-pulse bg-[var(--surface-bg)]" />
          ) : (
            <div className="space-y-4">
              <div className="rounded-lg border border-[var(--border)] p-4 space-y-1">
                <p className="text-sm text-[var(--text-muted)]">You have been invited to join</p>
                <p className="text-lg font-semibold text-[var(--text-primary)]">
                  {info.organization.name}
                </p>
                {info.positionTitle && (
                  <p className="text-sm text-[var(--text-muted)]">
                    Role: <span className="text-[var(--text-primary)]">{info.positionTitle}</span>
                  </p>
                )}
                <p className="text-xs text-[var(--text-muted)]">
                  Sent to {info.email}
                </p>
              </div>
              <Button
                className="w-full"
                onClick={handleAccept}
                disabled={accepting}
              >
                {accepting ? "Accepting…" : "Accept Invitation"}
              </Button>
              <p className="text-xs text-center" style={{ color: "var(--text-muted)" }}>
                You&apos;ll need to sign in if you haven&apos;t already. This invitation expires on{" "}
                {new Date(info.expiresAt).toLocaleDateString()}.
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

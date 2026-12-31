"use client";

import { useState, useEffect, useCallback } from "react";
import { Paperclip, Trash2, ExternalLink, Plus } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface Doc {
  id: string;
  name: string;
  url: string;
  mimeType: string | null;
  uploadedById: string;
  uploadedAt: string;
}

interface Props {
  proposalId: string;
  currentUserId: string;
}

export function ProposalDocuments({ proposalId, currentUserId }: Props) {
  const [docs, setDocs] = useState<Doc[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(() => {
    fetch(`/api/proposals/${proposalId}/documents`)
      .then((r) => r.json())
      .then((d) => { if (Array.isArray(d)) setDocs(d); });
  }, [proposalId]);

  useEffect(() => { load(); }, [load]);

  async function attach() {
    if (!name.trim() || !url.trim()) return;
    setSaving(true);
    try {
      await fetch(`/api/proposals/${proposalId}/documents`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, url }),
      });
      setName("");
      setUrl("");
      setShowForm(false);
      load();
    } finally {
      setSaving(false);
    }
  }

  async function remove(docId: string) {
    await fetch(`/api/proposals/${proposalId}/documents?docId=${docId}`, { method: "DELETE" });
    load();
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2 text-sm">
            <Paperclip className="h-4 w-4" />
            Documents ({docs.length})
          </CardTitle>
          <Button size="sm" variant="outline" onClick={() => setShowForm((v) => !v)}>
            <Plus className="h-3 w-3 mr-1" />
            Attach
          </Button>
        </div>
      </CardHeader>
      <CardContent className="pt-0 space-y-3">
        {showForm && (
          <div className="border border-[var(--border)] rounded-lg p-3 space-y-2 bg-[var(--surface-bg)]">
            <Input
              placeholder="Document name"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <Input
              placeholder="URL (https://...)"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
            />
            <div className="flex gap-2">
              <Button size="sm" onClick={attach} disabled={saving || !name.trim() || !url.trim()}>
                {saving ? "Saving…" : "Attach"}
              </Button>
              <Button size="sm" variant="outline" onClick={() => setShowForm(false)}>Cancel</Button>
            </div>
          </div>
        )}

        {docs.length === 0 && !showForm && (
          <p className="text-sm text-[var(--text-muted)]">No documents attached.</p>
        )}

        {docs.map((doc) => (
          <div
            key={doc.id}
            className="flex items-center gap-3 border border-[var(--border)] rounded-lg p-3"
          >
            <Paperclip className="h-4 w-4 text-[var(--text-muted)] shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-[var(--text-primary)] truncate">{doc.name}</p>
              <p className="text-xs text-[var(--text-muted)]">
                {new Date(doc.uploadedAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
              </p>
            </div>
            <a
              href={doc.url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[var(--brand-primary)] hover:underline"
            >
              <ExternalLink className="h-4 w-4" />
            </a>
            {doc.uploadedById === currentUserId && (
              <button
                onClick={() => remove(doc.id)}
                className="text-[var(--status-danger)] hover:opacity-70 transition-opacity"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

"use client";

import { useState, useEffect, useCallback } from "react";
import { Paperclip, Trash2, ExternalLink, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface Doc {
  id: string;
  title: string;
  content: string; // the URL
  createdById: string;
  createdAt: string;
}

interface Props {
  instanceId: string;
  currentUserId: string;
}

export function WorkflowInstanceDocuments({ instanceId, currentUserId }: Props) {
  const [docs, setDocs] = useState<Doc[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(() => {
    fetch(`/api/workflows/instances/${instanceId}/documents`)
      .then((r) => r.json())
      .then((d) => { if (Array.isArray(d)) setDocs(d); });
  }, [instanceId]);

  useEffect(() => { load(); }, [load]);

  async function attach() {
    if (!name.trim() || !url.trim()) return;
    setSaving(true);
    try {
      await fetch(`/api/workflows/instances/${instanceId}/documents`, {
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

  async function remove(itemId: string) {
    await fetch(`/api/workflows/instances/${instanceId}/documents?itemId=${itemId}`, { method: "DELETE" });
    load();
  }

  return (
    <div className="bg-[var(--surface-card)] border border-[var(--border)] rounded-lg p-4">
      <div className="flex items-center justify-between mb-3">
        <h2 className="font-semibold text-sm flex items-center gap-2">
          <Paperclip className="h-4 w-4" />
          Documents ({docs.length})
        </h2>
        <Button size="sm" variant="outline" onClick={() => setShowForm((v) => !v)}>
          <Plus className="h-3 w-3 mr-1" />
          Attach
        </Button>
      </div>

      {showForm && (
        <div className="border border-[var(--border)] rounded-lg p-3 space-y-2 bg-[var(--surface-bg)] mb-3">
          <Input placeholder="Document name" value={name} onChange={(e) => setName(e.target.value)} />
          <Input placeholder="URL (https://...)" value={url} onChange={(e) => setUrl(e.target.value)} />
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

      <div className="space-y-2">
        {docs.map((doc) => (
          <div key={doc.id} className="flex items-center gap-3 border border-[var(--border)] rounded-lg p-3">
            <Paperclip className="h-4 w-4 text-[var(--text-muted)] shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-[var(--text-primary)] truncate">{doc.title}</p>
              <p className="text-xs text-[var(--text-muted)]">
                {new Date(doc.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
              </p>
            </div>
            <a href={doc.content} target="_blank" rel="noopener noreferrer" className="text-[var(--brand-primary)] hover:opacity-70">
              <ExternalLink className="h-4 w-4" />
            </a>
            {doc.createdById === currentUserId && (
              <button onClick={() => remove(doc.id)} className="text-[var(--status-danger)] hover:opacity-70">
                <Trash2 className="h-4 w-4" />
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

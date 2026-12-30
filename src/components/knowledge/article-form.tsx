"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface Project { id: string; name: string }

interface ArticleFormProps {
  projects: Project[];
  initial?: {
    id?: string;
    title?: string;
    content?: string;
    tags?: string[];
    classification?: string;
    sourceType?: string;
    projectId?: string | null;
  };
  mode: "create" | "edit";
}

const CLASSIFICATIONS = [
  { value: "OFFICIAL", label: "Official" },
  { value: "OBSERVED", label: "Observed" },
  { value: "SUGGESTED", label: "Suggested" },
  { value: "OUTDATED", label: "Outdated" },
  { value: "DISPUTED", label: "Disputed" },
];

const SOURCE_TYPES = [
  { value: "MANUAL", label: "Manual" },
  { value: "DOCUMENT", label: "Document" },
  { value: "CONFIGURATION", label: "Configuration" },
  { value: "ACTIVITY", label: "Activity" },
];

export function ArticleForm({ projects, initial, mode }: ArticleFormProps) {
  const router = useRouter();
  const [title, setTitle] = useState(initial?.title ?? "");
  const [content, setContent] = useState(initial?.content ?? "");
  const [tagsRaw, setTagsRaw] = useState(initial?.tags?.join(", ") ?? "");
  const [classification, setClassification] = useState(initial?.classification ?? "OBSERVED");
  const [sourceType, setSourceType] = useState(initial?.sourceType ?? "MANUAL");
  const [projectId, setProjectId] = useState(initial?.projectId ?? "");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) { setError("Title is required"); return; }
    if (!content.trim()) { setError("Content is required"); return; }
    setLoading(true);
    setError("");

    const tags = tagsRaw.split(",").map((t) => t.trim()).filter(Boolean);
    const payload = {
      title,
      content,
      tags,
      classification,
      sourceType,
      projectId: projectId || null,
    };

    try {
      const url = mode === "create" ? "/api/knowledge" : `/api/knowledge/${initial?.id}`;
      const method = mode === "create" ? "POST" : "PATCH";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) { const d = await res.json(); throw new Error(d.error ?? "Failed"); }
      const data = await res.json();
      router.push(`/knowledge/${data.id}`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save");
      setLoading(false);
    }
  }

  const selectClass = "w-full h-9 rounded-md border px-3 text-sm";
  const selectStyle = { borderColor: "var(--border)", color: "var(--text-primary)", backgroundColor: "var(--surface-card)" };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-1">
        <label className="text-sm font-medium" style={{ color: "var(--text-primary)" }}>Title</label>
        <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Article title" />
      </div>

      <div className="space-y-1">
        <label className="text-sm font-medium" style={{ color: "var(--text-primary)" }}>Content</label>
        <textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          rows={12}
          placeholder="Write your article content here…"
          className="w-full rounded-md border p-3 text-sm resize-y font-mono"
          style={{ borderColor: "var(--border)", color: "var(--text-primary)", backgroundColor: "var(--surface-card)" }}
        />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1">
          <label className="text-sm font-medium" style={{ color: "var(--text-primary)" }}>Classification</label>
          <select value={classification} onChange={(e) => setClassification(e.target.value)} className={selectClass} style={selectStyle}>
            {CLASSIFICATIONS.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
          </select>
        </div>
        <div className="space-y-1">
          <label className="text-sm font-medium" style={{ color: "var(--text-primary)" }}>Source Type</label>
          <select value={sourceType} onChange={(e) => setSourceType(e.target.value)} className={selectClass} style={selectStyle}>
            {SOURCE_TYPES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
        </div>
      </div>

      <div className="space-y-1">
        <label className="text-sm font-medium" style={{ color: "var(--text-primary)" }}>Tags <span style={{ color: "var(--text-muted)" }}>(comma-separated)</span></label>
        <Input value={tagsRaw} onChange={(e) => setTagsRaw(e.target.value)} placeholder="e.g. engineering, process, onboarding" />
      </div>

      <div className="space-y-1">
        <label className="text-sm font-medium" style={{ color: "var(--text-primary)" }}>Linked Project <span style={{ color: "var(--text-muted)" }}>(optional)</span></label>
        <select value={projectId} onChange={(e) => setProjectId(e.target.value)} className={selectClass} style={selectStyle}>
          <option value="">None</option>
          {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </div>

      {error && <p className="text-sm text-red-500">{error}</p>}

      <Button type="submit" disabled={loading} className="w-full">
        {loading ? "Saving…" : mode === "create" ? "Create Article" : "Save Changes"}
      </Button>
    </form>
  );
}

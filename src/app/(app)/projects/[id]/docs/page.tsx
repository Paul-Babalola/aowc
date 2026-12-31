"use client";

import { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import {
  Plus, Trash2, ExternalLink, FileText, CheckCircle, XCircle,
  ChevronDown, ChevronUp, History, Upload, Send,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ProjectHeader } from "@/components/projects/project-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface Project {
  id: string;
  name: string;
  status: string;
  health: string;
  progress: number;
}

interface DocVersion {
  id: string;
  version: number;
  url: string;
  name: string;
  uploadedById: string;
  note: string | null;
  createdAt: string;
}

interface Doc {
  id: string;
  name: string;
  url: string;
  mimeType: string | null;
  version: number;
  uploadedAt: string;
  approvalStatus: "PENDING" | "IN_REVIEW" | "APPROVED" | "REJECTED";
  approvedAt: string | null;
  reviewNote: string | null;
  uploadedById: string;
}

function approvalVariant(s: string): "info" | "warning" | "success" | "danger" | "muted" {
  if (s === "APPROVED") return "success";
  if (s === "REJECTED") return "danger";
  if (s === "IN_REVIEW") return "warning";
  return "muted";
}

function approvalLabel(s: string) {
  if (s === "IN_REVIEW") return "In Review";
  return s.charAt(0) + s.slice(1).toLowerCase();
}

export default function ProjectDocsPage() {
  const { id } = useParams<{ id: string }>();
  const [project, setProject] = useState<Project | null>(null);
  const [docs, setDocs] = useState<Doc[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Per-doc expanded state
  const [expandedVersions, setExpandedVersions] = useState<Record<string, boolean>>({});
  const [versions, setVersions] = useState<Record<string, DocVersion[]>>({});
  const [rejectNote, setRejectNote] = useState<Record<string, string>>({});
  const [showNewVersionForm, setShowNewVersionForm] = useState<Record<string, boolean>>({});
  const [newVersionUrl, setNewVersionUrl] = useState<Record<string, string>>({});
  const [newVersionName, setNewVersionName] = useState<Record<string, string>>({});
  const [newVersionNote, setNewVersionNote] = useState<Record<string, string>>({});

  useEffect(() => {
    async function load() {
      setLoading(true);
      const [projRes, docsRes] = await Promise.all([
        fetch(`/api/projects/${id}`),
        fetch(`/api/projects/${id}/documents`),
      ]);
      if (projRes.ok) setProject(await projRes.json());
      if (docsRes.ok) setDocs(await docsRes.json());
      setLoading(false);
    }
    load();
  }, [id]);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const res = await fetch(`/api/projects/${id}/documents`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: name.trim(), url: url.trim() }),
    });
    setSaving(false);
    if (res.ok) {
      const doc = await res.json();
      setDocs((prev) => [doc, ...prev]);
      setName(""); setUrl(""); setShowForm(false);
    } else {
      const data = await res.json().catch(() => ({}));
      setError(data.error ?? "Failed to add document");
    }
  }

  async function handleDelete(docId: string) {
    const res = await fetch(`/api/projects/${id}/documents/${docId}`, { method: "DELETE" });
    if (res.ok) setDocs((prev) => prev.filter((d) => d.id !== docId));
  }

  async function handleApprovalAction(docId: string, action: "submit_for_review" | "approve" | "reject", note?: string) {
    const res = await fetch(`/api/projects/${id}/documents/${docId}/approve`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, note }),
    });
    if (res.ok) {
      const updated = await res.json();
      setDocs((prev) => prev.map((d) => (d.id === docId ? { ...d, ...updated } : d)));
      setRejectNote((prev) => ({ ...prev, [docId]: "" }));
    }
  }

  async function toggleVersions(docId: string) {
    const next = !expandedVersions[docId];
    setExpandedVersions((prev) => ({ ...prev, [docId]: next }));
    if (next && !versions[docId]) {
      const res = await fetch(`/api/projects/${id}/documents/${docId}/versions`);
      if (res.ok) { const data = await res.json(); setVersions((prev) => ({ ...prev, [docId]: data })); }
    }
  }

  async function uploadNewVersion(docId: string) {
    const vUrl = newVersionUrl[docId];
    const vName = newVersionName[docId];
    if (!vUrl || !vName) return;
    const res = await fetch(`/api/projects/${id}/documents/${docId}/versions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: vUrl, name: vName, note: newVersionNote[docId] ?? null }),
    });
    if (res.ok) {
      const updated = await res.json();
      setDocs((prev) => prev.map((d) => (d.id === docId ? { ...d, ...updated } : d)));
      setShowNewVersionForm((prev) => ({ ...prev, [docId]: false }));
      setNewVersionUrl((prev) => ({ ...prev, [docId]: "" }));
      setNewVersionName((prev) => ({ ...prev, [docId]: "" }));
      setNewVersionNote((prev) => ({ ...prev, [docId]: "" }));
      // Refresh versions
      const vRes = await fetch(`/api/projects/${id}/documents/${docId}/versions`);
      if (vRes.ok) { const vData = await vRes.json(); setVersions((prev) => ({ ...prev, [docId]: vData })); }
    }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-24 rounded-xl bg-[var(--surface-bg)] animate-pulse" />
        <div className="h-48 rounded-xl bg-[var(--surface-bg)] animate-pulse" />
      </div>
    );
  }

  if (!project) return <p className="text-sm text-[var(--text-muted)]">Project not found.</p>;

  return (
    <div className="space-y-5">
      <ProjectHeader
        id={id}
        name={project.name}
        status={project.status}
        health={project.health}
        progress={project.progress}
        activeTab="docs"
      />

      <div className="flex items-center justify-between">
        <span className="text-sm text-[var(--text-muted)]">
          {docs.length} document{docs.length !== 1 ? "s" : ""}
        </span>
        <Button size="sm" onClick={() => setShowForm((v) => !v)}>
          <Plus className="h-4 w-4 mr-1" />
          Add Document
        </Button>
      </div>

      {showForm && (
        <Card>
          <CardHeader>
            <CardTitle>Add Document Link</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleAdd} className="space-y-3">
              <div>
                <label className="text-xs font-medium text-[var(--text-muted)] block mb-1">Name *</label>
                <Input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Project Brief" required />
              </div>
              <div>
                <label className="text-xs font-medium text-[var(--text-muted)] block mb-1">URL *</label>
                <Input type="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" required />
              </div>
              {error && <p className="text-xs text-[var(--status-danger)]">{error}</p>}
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setShowForm(false)}>Cancel</Button>
                <Button type="submit" size="sm" disabled={saving || !name.trim() || !url.trim()}>
                  {saving ? "Adding…" : "Add"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {docs.length === 0 && !showForm ? (
        <div className="flex flex-col items-center justify-center py-24 text-center">
          <FileText className="h-10 w-10 text-[var(--text-muted)] mb-3" />
          <p className="text-sm font-medium text-[var(--text-primary)] mb-1">No documents yet</p>
          <p className="text-sm text-[var(--text-muted)] mb-4">Link documents, specs, or references to this project</p>
          <Button size="sm" onClick={() => setShowForm(true)}>
            <Plus className="h-4 w-4 mr-1" />
            Add Document
          </Button>
        </div>
      ) : (
        <div className="space-y-3">
          {docs.map((doc) => (
            <Card key={doc.id}>
              <CardContent className="pt-4">
                <div className="flex items-start gap-3">
                  <FileText className="h-5 w-5 text-[var(--text-muted)] mt-0.5 shrink-0" />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-medium text-[var(--text-primary)]">{doc.name}</span>
                      <Badge variant="muted" className="text-xs">v{doc.version}</Badge>
                      <Badge variant={approvalVariant(doc.approvalStatus)}>{approvalLabel(doc.approvalStatus)}</Badge>
                    </div>
                    <a
                      href={doc.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1 text-xs text-[var(--brand-primary)] hover:underline mt-0.5"
                    >
                      <ExternalLink className="h-3 w-3" />
                      {doc.url.length > 60 ? doc.url.slice(0, 60) + "…" : doc.url}
                    </a>
                    {doc.reviewNote && (
                      <p className="text-xs text-[var(--text-muted)] mt-1 italic">{doc.reviewNote}</p>
                    )}
                    <p className="text-xs text-[var(--text-muted)] mt-1">
                      Added {new Date(doc.uploadedAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                    </p>

                    {/* Approval actions */}
                    <div className="flex flex-wrap gap-2 mt-3">
                      {doc.approvalStatus === "PENDING" && (
                        <Button size="sm" variant="outline" onClick={() => handleApprovalAction(doc.id, "submit_for_review")}>
                          <Send className="h-3.5 w-3.5 mr-1" />
                          Submit for review
                        </Button>
                      )}
                      {doc.approvalStatus === "REJECTED" && (
                        <Button size="sm" variant="outline" onClick={() => setShowNewVersionForm((p) => ({ ...p, [doc.id]: true }))}>
                          <Upload className="h-3.5 w-3.5 mr-1" />
                          Upload revised version
                        </Button>
                      )}
                      {doc.approvalStatus === "IN_REVIEW" && (
                        <>
                          <Button size="sm" onClick={() => handleApprovalAction(doc.id, "approve")}>
                            <CheckCircle className="h-3.5 w-3.5 mr-1" />
                            Approve
                          </Button>
                          <div className="flex gap-1">
                            <Input
                              className="h-8 text-xs w-48"
                              placeholder="Rejection note…"
                              value={rejectNote[doc.id] ?? ""}
                              onChange={(e) => setRejectNote((p) => ({ ...p, [doc.id]: e.target.value }))}
                            />
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleApprovalAction(doc.id, "reject", rejectNote[doc.id])}
                            >
                              <XCircle className="h-3.5 w-3.5 mr-1" />
                              Reject
                            </Button>
                          </div>
                        </>
                      )}
                    </div>

                    {/* New version form */}
                    {showNewVersionForm[doc.id] && (
                      <div className="mt-3 p-3 border border-[var(--border)] rounded-lg space-y-2">
                        <p className="text-xs font-medium text-[var(--text-muted)]">Upload revised version</p>
                        <Input
                          placeholder="New name"
                          value={newVersionName[doc.id] ?? ""}
                          onChange={(e) => setNewVersionName((p) => ({ ...p, [doc.id]: e.target.value }))}
                        />
                        <Input
                          type="url"
                          placeholder="New URL (https://…)"
                          value={newVersionUrl[doc.id] ?? ""}
                          onChange={(e) => setNewVersionUrl((p) => ({ ...p, [doc.id]: e.target.value }))}
                        />
                        <Input
                          placeholder="Change note (optional)"
                          value={newVersionNote[doc.id] ?? ""}
                          onChange={(e) => setNewVersionNote((p) => ({ ...p, [doc.id]: e.target.value }))}
                        />
                        <div className="flex gap-2 justify-end">
                          <Button size="sm" variant="outline" onClick={() => setShowNewVersionForm((p) => ({ ...p, [doc.id]: false }))}>
                            Cancel
                          </Button>
                          <Button
                            size="sm"
                            onClick={() => uploadNewVersion(doc.id)}
                            disabled={!newVersionUrl[doc.id] || !newVersionName[doc.id]}
                          >
                            Upload
                          </Button>
                        </div>
                      </div>
                    )}

                    {/* Version history toggle */}
                    <button
                      className="flex items-center gap-1 text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] mt-2 transition-colors"
                      onClick={() => toggleVersions(doc.id)}
                    >
                      <History className="h-3.5 w-3.5" />
                      Version history
                      {expandedVersions[doc.id] ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                    </button>

                    {expandedVersions[doc.id] && (
                      <div className="mt-2 space-y-1 pl-4 border-l-2 border-[var(--border)]">
                        {(versions[doc.id] ?? []).length === 0 ? (
                          <p className="text-xs text-[var(--text-muted)]">No previous versions.</p>
                        ) : (
                          (versions[doc.id] ?? []).map((v) => (
                            <div key={v.id} className="flex items-center gap-2 text-xs py-1">
                              <Badge variant="muted" className="text-xs shrink-0">v{v.version}</Badge>
                              <a href={v.url} target="_blank" rel="noopener noreferrer" className="text-[var(--brand-primary)] hover:underline truncate">
                                {v.name}
                              </a>
                              <span className="text-[var(--text-muted)] shrink-0">{new Date(v.createdAt).toLocaleDateString()}</span>
                              {v.note && <span className="text-[var(--text-muted)] italic truncate">{v.note}</span>}
                            </div>
                          ))
                        )}
                      </div>
                    )}
                  </div>

                  <button
                    onClick={() => handleDelete(doc.id)}
                    className="p-1.5 rounded-md text-[var(--text-muted)] hover:text-[var(--status-danger)] transition-colors shrink-0"
                    title="Delete"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

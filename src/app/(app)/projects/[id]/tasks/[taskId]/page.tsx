"use client";

import { useState, useEffect, useRef } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ChevronLeft, Plus, Clock, MessageSquare, List, Info, Users, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { TimerButton } from "@/components/timesheets/timer-button";

type TabKey = "details" | "subtasks" | "comments" | "time" | "contributors";

interface Task {
  id: string;
  title: string;
  description: string | null;
  status: string;
  priority: string;
  dueDate: string | null;
  startDate: string | null;
  estimatedHours: number | null;
  actualHours: number | null;
  parentId: string | null;
  ownerMember: { user: { name: string | null; avatarUrl: string | null } } | null;
  subtasks: SubtaskItem[];
  dependsOn: { id: string; dependsOn: { id: string; title: string; status: string } }[];
  milestone: { id: string; title: string } | null;
}

interface SubtaskItem {
  id: string;
  title: string;
  status: string;
  priority: string;
}

interface Comment {
  id: string;
  body: string;
  authorId: string;
  authorName: string;
  createdAt: string;
}

interface TimeEntry {
  id: string;
  date: string;
  hours: number;
  note: string | null;
  loggedByName: string;
}

function priorityVariant(p?: string): "danger" | "warning" | "info" | "muted" {
  if (p === "CRITICAL") return "danger";
  if (p === "HIGH") return "warning";
  if (p === "MEDIUM") return "info";
  return "muted";
}

function statusVariant(s?: string): "success" | "info" | "warning" | "muted" | "outline" {
  const lc = (s ?? "").toLowerCase();
  if (lc === "done" || lc === "completed") return "success";
  if (lc === "in_progress" || lc === "active") return "info";
  if (lc === "in_review" || lc === "waiting") return "warning";
  if (lc === "backlog") return "muted";
  return "outline";
}

function formatStatus(s: string) {
  return s.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function fmt(d: string) {
  return new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

// ─── Details Tab ──────────────────────────────────────────────────────────────

function DetailsTab({
  task,
  projectId,
  taskId,
  onUpdate,
}: {
  task: Task;
  projectId: string;
  taskId: string;
  onUpdate: (t: Task) => void;
}) {
  const [desc, setDesc] = useState(task.description ?? "");
  const [estHours, setEstHours] = useState(task.estimatedHours != null ? String(task.estimatedHours) : "");
  const [dueDate, setDueDate] = useState(task.dueDate ? task.dueDate.slice(0, 10) : "");
  const [saving, setSaving] = useState(false);

  async function save(patch: Record<string, unknown>) {
    setSaving(true);
    const res = await fetch(`/api/projects/${projectId}/tasks/${taskId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    setSaving(false);
    if (res.ok) onUpdate(await res.json());
  }

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader><CardTitle>Description</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <textarea
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
            rows={5}
            placeholder="Add a description…"
            className="w-full rounded-md border border-[var(--border)] bg-white px-3 py-2 text-sm text-[var(--text-primary)] resize-none placeholder:text-[var(--text-muted)]"
          />
          <div className="flex justify-end">
            <Button size="sm" disabled={saving} onClick={() => save({ description: desc })}>
              {saving ? "Saving…" : "Save"}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Estimates &amp; Dates</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-medium text-[var(--text-muted)] block mb-1">Estimated hours</label>
              <div className="flex gap-2">
                <Input
                  type="number"
                  min={0}
                  step={0.5}
                  value={estHours}
                  onChange={(e) => setEstHours(e.target.value)}
                  placeholder="e.g. 4"
                />
                <Button size="sm" variant="outline" onClick={() => save({ estimatedHours: estHours ? Number(estHours) : null })}>
                  Save
                </Button>
              </div>
            </div>
            <div>
              <label className="text-xs font-medium text-[var(--text-muted)] block mb-1">Due date</label>
              <div className="flex gap-2">
                <Input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                />
                <Button size="sm" variant="outline" onClick={() => save({ dueDate: dueDate ? new Date(dueDate).toISOString() : null })}>
                  Save
                </Button>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {task.dependsOn.length > 0 && (
        <Card>
          <CardHeader><CardTitle>Dependencies</CardTitle></CardHeader>
          <CardContent>
            <div className="space-y-2">
              {task.dependsOn.map((dep) => (
                <div key={dep.id} className="flex items-center gap-2 text-sm">
                  <span className="text-[var(--text-muted)]">Depends on:</span>
                  <Link
                    href={`/projects/${projectId}/tasks/${dep.dependsOn.id}`}
                    className="font-medium text-[var(--brand-primary)] hover:underline"
                  >
                    {dep.dependsOn.title}
                  </Link>
                  <Badge variant={statusVariant(dep.dependsOn.status)}>{formatStatus(dep.dependsOn.status)}</Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {task.parentId && (
        <Card>
          <CardHeader><CardTitle>Parent Task</CardTitle></CardHeader>
          <CardContent>
            <Link
              href={`/projects/${projectId}/tasks/${task.parentId}`}
              className="text-sm text-[var(--brand-primary)] hover:underline"
            >
              View parent task
            </Link>
          </CardContent>
        </Card>
      )}

      {task.milestone && (
        <Card>
          <CardHeader><CardTitle>Milestone</CardTitle></CardHeader>
          <CardContent>
            <span className="text-sm text-[var(--text-primary)]">{task.milestone.title}</span>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

// ─── Subtasks Tab ─────────────────────────────────────────────────────────────

function SubtasksTab({
  subtasks,
  projectId,
  taskId,
  onCreated,
}: {
  subtasks: SubtaskItem[];
  projectId: string;
  taskId: string;
  onCreated: (t: SubtaskItem) => void;
}) {
  const [newTitle, setNewTitle] = useState("");
  const [creating, setCreating] = useState(false);

  async function createSubtask() {
    if (!newTitle.trim()) return;
    setCreating(true);
    const res = await fetch(`/api/projects/${projectId}/tasks`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: newTitle.trim(), parentId: taskId }),
    });
    setCreating(false);
    if (res.ok) {
      const t = await res.json();
      onCreated({ id: t.id, title: t.title, status: t.status, priority: t.priority });
      setNewTitle("");
    }
  }

  return (
    <div className="space-y-4">
      <div className="card overflow-hidden">
        <table className="data-table">
          <thead>
            <tr>
              <th>Subtask</th>
              <th style={{ width: 140 }}>Status</th>
              <th style={{ width: 120 }}>Priority</th>
            </tr>
          </thead>
          <tbody>
            {subtasks.length === 0 ? (
              <tr>
                <td colSpan={3} className="py-10 text-center text-sm text-[var(--text-muted)]">
                  No subtasks yet.
                </td>
              </tr>
            ) : (
              subtasks.map((s) => (
                <tr key={s.id} className="border-b border-[var(--border)] last:border-0 hover:bg-[var(--surface-bg)]">
                  <td className="py-2.5 pr-4">
                    <Link
                      href={`/projects/${projectId}/tasks/${s.id}`}
                      className="text-sm font-medium text-[var(--text-primary)] hover:text-[var(--brand-primary)] hover:underline"
                    >
                      {s.title}
                    </Link>
                  </td>
                  <td className="py-2.5 pr-4">
                    <Badge variant={statusVariant(s.status)}>{formatStatus(s.status)}</Badge>
                  </td>
                  <td className="py-2.5">
                    <Badge variant={priorityVariant(s.priority)}>{s.priority.charAt(0) + s.priority.slice(1).toLowerCase()}</Badge>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="flex gap-2">
        <Input
          value={newTitle}
          onChange={(e) => setNewTitle(e.target.value)}
          placeholder="New subtask title…"
          onKeyDown={(e) => e.key === "Enter" && createSubtask()}
        />
        <Button size="sm" disabled={creating || !newTitle.trim()} onClick={createSubtask}>
          <Plus className="h-4 w-4 mr-1" />
          {creating ? "Adding…" : "Add"}
        </Button>
      </div>
    </div>
  );
}

// ─── Comments Tab ─────────────────────────────────────────────────────────────

function CommentsTab({ projectId, taskId }: { projectId: string; taskId: string }) {
  const [comments, setComments] = useState<Comment[]>([]);
  const [loading, setLoading] = useState(true);
  const [newComment, setNewComment] = useState("");
  const [posting, setPosting] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch(`/api/projects/${projectId}/tasks/${taskId}/comments`)
      .then((r) => r.json())
      .then((data) => { setComments(data); setLoading(false); });
  }, [projectId, taskId]);

  async function postComment() {
    if (!newComment.trim()) return;
    setPosting(true);
    const res = await fetch(`/api/projects/${projectId}/tasks/${taskId}/comments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ body: newComment.trim() }),
    });
    setPosting(false);
    if (res.ok) {
      const c = await res.json();
      setComments((prev) => [...prev, c]);
      setNewComment("");
      setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: "smooth" }), 50);
    }
  }

  return (
    <div className="space-y-4">
      <div className="card divide-y divide-[var(--border)]">
        {loading ? (
          <div className="py-10 text-center text-sm text-[var(--text-muted)]">Loading…</div>
        ) : comments.length === 0 ? (
          <div className="py-10 text-center text-sm text-[var(--text-muted)]">No comments yet. Be the first!</div>
        ) : (
          comments.map((c) => (
            <div key={c.id} className="px-4 py-3">
              <div className="flex items-center gap-2 mb-1">
                <span className="text-xs font-medium text-[var(--text-primary)]">{c.authorName}</span>
                <span className="text-xs text-[var(--text-muted)]">{fmt(c.createdAt)}</span>
              </div>
              <p className="text-sm text-[var(--text-primary)] whitespace-pre-wrap">{c.body}</p>
            </div>
          ))
        )}
        <div ref={bottomRef} />
      </div>

      <div className="space-y-2">
        <textarea
          value={newComment}
          onChange={(e) => setNewComment(e.target.value)}
          rows={3}
          placeholder="Add a comment…"
          className="w-full rounded-md border border-[var(--border)] bg-white px-3 py-2 text-sm text-[var(--text-primary)] resize-none placeholder:text-[var(--text-muted)]"
        />
        <div className="flex justify-end">
          <Button size="sm" disabled={posting || !newComment.trim()} onClick={postComment}>
            {posting ? "Posting…" : "Post comment"}
          </Button>
        </div>
      </div>
    </div>
  );
}

// ─── Time Log Tab ─────────────────────────────────────────────────────────────

function TimeTab({
  projectId,
  taskId,
  estimatedHours,
}: {
  projectId: string;
  taskId: string;
  estimatedHours?: number | null;
}) {
  const [entries, setEntries] = useState<TimeEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [hours, setHours] = useState("");
  const [note, setNote] = useState("");
  const [logging, setLogging] = useState(false);

  useEffect(() => {
    fetch(`/api/projects/${projectId}/tasks/${taskId}/time`)
      .then((r) => r.json())
      .then((data) => { setEntries(data); setLoading(false); });
  }, [projectId, taskId]);

  const totalLogged = entries.reduce((sum, e) => sum + e.hours, 0);

  async function logTime() {
    if (!hours || Number(hours) <= 0) return;
    setLogging(true);
    const res = await fetch(`/api/projects/${projectId}/tasks/${taskId}/time`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ hours: Number(hours), date, note: note || undefined }),
    });
    setLogging(false);
    if (res.ok) {
      const e = await res.json();
      setEntries((prev) => [e, ...prev]);
      setHours("");
      setNote("");
    }
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="card p-4 text-center">
          <p className="text-xs text-[var(--text-muted)] mb-1">Estimated</p>
          <p className="text-2xl font-semibold text-[var(--text-primary)]">
            {estimatedHours ?? "—"}<span className="text-sm font-normal text-[var(--text-muted)] ml-1">hrs</span>
          </p>
        </div>
        <div className="card p-4 text-center">
          <p className="text-xs text-[var(--text-muted)] mb-1">Logged</p>
          <p className="text-2xl font-semibold text-[var(--text-primary)]">
            {totalLogged.toFixed(1)}<span className="text-sm font-normal text-[var(--text-muted)] ml-1">hrs</span>
          </p>
        </div>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Log time</CardTitle>
          <TimerButton projectId={projectId} taskId={taskId} />
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 mb-3">
            <div>
              <label className="text-xs font-medium text-[var(--text-muted)] block mb-1">Date</label>
              <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
            <div>
              <label className="text-xs font-medium text-[var(--text-muted)] block mb-1">Hours</label>
              <Input
                type="number"
                min={0.5}
                step={0.5}
                value={hours}
                onChange={(e) => setHours(e.target.value)}
                placeholder="e.g. 2"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-[var(--text-muted)] block mb-1">Note (optional)</label>
              <Input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="What did you work on?"
              />
            </div>
          </div>
          <Button size="sm" disabled={logging || !hours || Number(hours) <= 0} onClick={logTime}>
            {logging ? "Logging…" : "Log time"}
          </Button>
        </CardContent>
      </Card>

      <div className="card overflow-hidden">
        <table className="data-table">
          <thead>
            <tr>
              <th>Date</th>
              <th style={{ width: 100 }}>Hours</th>
              <th>Note</th>
              <th style={{ width: 160 }}>Logged by</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={4} className="py-8 text-center text-sm text-[var(--text-muted)]">Loading…</td></tr>
            ) : entries.length === 0 ? (
              <tr><td colSpan={4} className="py-8 text-center text-sm text-[var(--text-muted)]">No time logged yet.</td></tr>
            ) : (
              entries.map((e) => (
                <tr key={e.id} className="border-b border-[var(--border)] last:border-0 hover:bg-[var(--surface-bg)]">
                  <td className="py-2.5 pr-4 text-sm text-[var(--text-primary)]">
                    {new Date(e.date).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                  </td>
                  <td className="py-2.5 pr-4 text-sm font-medium text-[var(--text-primary)]">{e.hours} hrs</td>
                  <td className="py-2.5 pr-4 text-sm text-[var(--text-muted)]">{e.note ?? "—"}</td>
                  <td className="py-2.5 text-sm text-[var(--text-muted)]">{e.loggedByName}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ─── Contributors Tab ─────────────────────────────────────────────────────────

interface Contributor {
  id: string;
  userId: string;
  note: string | null;
  user: { id: string; name: string | null; email: string; avatarUrl: string | null };
}

interface OrgMember {
  id: string;
  userId: string;
  user: { id: string; name: string | null; email: string };
}

function ContributorsTab({ projectId, taskId }: { projectId: string; taskId: string }) {
  const [contributors, setContributors] = useState<Contributor[]>([]);
  const [members, setMembers] = useState<OrgMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState("");

  useEffect(() => {
    Promise.all([
      fetch(`/api/projects/${projectId}/tasks/${taskId}/contributors`).then((r) => r.json()),
      fetch("/api/people").then((r) => r.json()),
    ]).then(([contribs, ppl]) => {
      setContributors(Array.isArray(contribs) ? contribs : []);
      setMembers(Array.isArray(ppl) ? ppl : []);
      setLoading(false);
    });
  }, [projectId, taskId]);

  const contributorUserIds = new Set(contributors.map((c) => c.userId));
  const available = members.filter((m) => !contributorUserIds.has(m.userId));

  async function addContributor() {
    if (!selectedUserId) return;
    setAdding(true);
    const res = await fetch(`/api/projects/${projectId}/tasks/${taskId}/contributors`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: selectedUserId }),
    });
    setAdding(false);
    if (res.ok) {
      const c = await res.json();
      setContributors((prev) => [...prev, c]);
      setSelectedUserId("");
    }
  }

  async function removeContributor(userId: string) {
    await fetch(`/api/projects/${projectId}/tasks/${taskId}/contributors/${userId}`, { method: "DELETE" });
    setContributors((prev) => prev.filter((c) => c.userId !== userId));
  }

  if (loading) return <div className="h-24 rounded-xl bg-[var(--surface-bg)] animate-pulse" />;

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader><CardTitle>Add Contributor</CardTitle></CardHeader>
        <CardContent>
          <div className="flex gap-2">
            <select
              value={selectedUserId}
              onChange={(e) => setSelectedUserId(e.target.value)}
              className="flex-1 rounded-md border border-[var(--border)] bg-white px-3 py-2 text-sm text-[var(--text-primary)]"
            >
              <option value="">Select a person…</option>
              {available.map((m) => (
                <option key={m.userId} value={m.userId}>
                  {m.user.name ?? m.user.email}
                </option>
              ))}
            </select>
            <Button size="sm" disabled={adding || !selectedUserId} onClick={addContributor}>
              <Plus className="h-4 w-4 mr-1" />
              {adding ? "Adding…" : "Add"}
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="card overflow-hidden">
        {contributors.length === 0 ? (
          <p className="py-8 text-center text-sm text-[var(--text-muted)]">No contributors yet.</p>
        ) : (
          <div className="divide-y divide-[var(--border)]">
            {contributors.map((c) => (
              <div key={c.id} className="flex items-center gap-3 px-4 py-3">
                <div className="h-8 w-8 rounded-full bg-[var(--surface-bg)] flex items-center justify-center shrink-0">
                  {c.user.avatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={c.user.avatarUrl} alt="" className="h-8 w-8 rounded-full object-cover" />
                  ) : (
                    <span className="text-xs font-medium text-[var(--text-muted)]">
                      {(c.user.name ?? c.user.email).charAt(0).toUpperCase()}
                    </span>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-[var(--text-primary)]">{c.user.name ?? c.user.email}</p>
                  {c.note && <p className="text-xs text-[var(--text-muted)]">{c.note}</p>}
                </div>
                <button
                  onClick={() => removeContributor(c.userId)}
                  className="p-1 rounded hover:bg-[var(--surface-bg)] transition-colors"
                  aria-label="Remove contributor"
                >
                  <X className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

const TABS: { key: TabKey; label: string; icon: React.ElementType }[] = [
  { key: "details",      label: "Details",      icon: Info },
  { key: "subtasks",     label: "Subtasks",     icon: List },
  { key: "comments",     label: "Comments",     icon: MessageSquare },
  { key: "time",         label: "Time Log",     icon: Clock },
  { key: "contributors", label: "Contributors", icon: Users },
];

export default function TaskDetailPage() {
  const { id: projectId, taskId } = useParams<{ id: string; taskId: string }>();
  const [task, setTask] = useState<Task | null>(null);
  const [activeTab, setActiveTab] = useState<TabKey>("details");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`/api/projects/${projectId}/tasks/${taskId}`)
      .then((r) => r.json())
      .then((data) => { setTask(data); setLoading(false); })
      .catch(() => setLoading(false));
  }, [projectId, taskId]);

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-6 w-32 rounded bg-[var(--surface-bg)] animate-pulse" />
        <div className="h-28 rounded-xl bg-[var(--surface-bg)] animate-pulse" />
      </div>
    );
  }

  if (!task) {
    return <p className="text-sm text-[var(--text-muted)]">Task not found.</p>;
  }

  return (
    <div className="space-y-5">
      {/* Back nav */}
      <Link
        href={`/projects/${projectId}/list`}
        className="inline-flex items-center gap-1 text-sm text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
      >
        <ChevronLeft className="h-4 w-4" />
        Back to list
      </Link>

      {/* Task header card */}
      <div className="card p-5 space-y-3">
        <h1 className="text-xl font-semibold text-[var(--text-primary)] leading-snug">{task.title}</h1>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={statusVariant(task.status)}>{formatStatus(task.status)}</Badge>
          <Badge variant={priorityVariant(task.priority)}>{task.priority.charAt(0) + task.priority.slice(1).toLowerCase()} priority</Badge>
          {task.ownerMember && (
            <span className="text-xs text-[var(--text-muted)]">
              Owner: <span className="text-[var(--text-primary)] font-medium">{task.ownerMember.user.name ?? "—"}</span>
            </span>
          )}
          {task.dueDate && (
            <span className="text-xs text-[var(--text-muted)]">
              Due: <span className="text-[var(--text-primary)] font-medium">{fmt(task.dueDate)}</span>
            </span>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 border-b border-[var(--border)]">
        {TABS.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            onClick={() => setActiveTab(key)}
            className={[
              "flex items-center gap-1.5 px-4 py-2 text-sm font-medium transition-colors border-b-2 -mb-px",
              activeTab === key
                ? "border-[var(--brand-primary)] text-[var(--brand-primary)]"
                : "border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]",
            ].join(" ")}
          >
            <Icon className="h-3.5 w-3.5" />
            {label}
            {key === "subtasks" && task.subtasks.length > 0 && (
              <span className="ml-0.5 text-xs rounded-full bg-[var(--surface-bg)] px-1.5 py-0.5 text-[var(--text-muted)]">
                {task.subtasks.length}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Tab content */}
      {activeTab === "details" && (
        <DetailsTab task={task} projectId={projectId} taskId={taskId} onUpdate={setTask} />
      )}
      {activeTab === "subtasks" && (
        <SubtasksTab
          subtasks={task.subtasks}
          projectId={projectId}
          taskId={taskId}
          onCreated={(s) => setTask((prev) => prev ? { ...prev, subtasks: [...prev.subtasks, s] } : prev)}
        />
      )}
      {activeTab === "comments" && (
        <CommentsTab projectId={projectId} taskId={taskId} />
      )}
      {activeTab === "time" && (
        <TimeTab projectId={projectId} taskId={taskId} estimatedHours={task.estimatedHours} />
      )}
      {activeTab === "contributors" && (
        <ContributorsTab projectId={projectId} taskId={taskId} />
      )}
    </div>
  );
}

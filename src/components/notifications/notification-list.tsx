"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, CheckCheck, MessageSquare, AtSign, GitBranch, Info, CheckSquare } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface NotificationItem {
  id: string;
  type: string;
  title: string;
  body: string | null;
  link: string | null;
  isRead: boolean;
  createdAt: string;
  senderName: string | null;
}

function typeIcon(type: string) {
  switch (type) {
    case "TASK_ASSIGNED":  return <CheckSquare className="h-4 w-4 text-blue-500" />;
    case "COMMENT":        return <MessageSquare className="h-4 w-4 text-purple-500" />;
    case "MENTION":        return <AtSign className="h-4 w-4 text-amber-500" />;
    case "WORKFLOW_STEP":  return <GitBranch className="h-4 w-4 text-green-500" />;
    default:               return <Info className="h-4 w-4 text-[var(--text-muted)]" />;
  }
}

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

interface Props {
  notifications: NotificationItem[];
}

export function NotificationList({ notifications: initial }: Props) {
  const router = useRouter();
  const [items, setItems] = useState(initial);
  const [tab, setTab] = useState<"all" | "unread">("all");
  const [loading, setLoading] = useState(false);

  const visible = tab === "unread" ? items.filter((n) => !n.isRead) : items;
  const unreadCount = items.filter((n) => !n.isRead).length;

  async function markRead(id: string) {
    setItems((prev) => prev.map((n) => n.id === id ? { ...n, isRead: true } : n));
    await fetch(`/api/notifications/${id}`, { method: "PATCH" });
  }

  async function markAllRead() {
    setLoading(true);
    try {
      await fetch("/api/notifications/read-all", { method: "POST" });
      setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
    } finally {
      setLoading(false);
    }
  }

  async function handleClick(item: NotificationItem) {
    if (!item.isRead) await markRead(item.id);
    if (item.link) {
      router.push(item.link);
    }
  }

  return (
    <div className="space-y-5 max-w-2xl">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-lg font-semibold text-[var(--text-primary)]">Notifications</h1>
          {unreadCount > 0 && (
            <p className="text-sm text-[var(--text-muted)]">{unreadCount} unread</p>
          )}
        </div>
        {unreadCount > 0 && (
          <Button size="sm" variant="outline" onClick={markAllRead} disabled={loading}>
            <CheckCheck className="h-4 w-4 mr-1.5" />
            Mark all read
          </Button>
        )}
      </div>

      <div className="flex gap-1 border-b border-[var(--border)]">
        {(["all", "unread"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={cn(
              "px-4 py-2 text-sm font-medium transition-colors border-b-2 -mb-px",
              tab === t
                ? "border-[var(--brand-primary)] text-[var(--brand-primary)]"
                : "border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]",
            )}
          >
            {t === "all" ? "All" : "Unread"}
            {t === "unread" && unreadCount > 0 && (
              <Badge variant="default" className="ml-1.5 text-xs py-0 px-1.5">
                {unreadCount}
              </Badge>
            )}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-24 text-center">
          <div className="h-12 w-12 rounded-full bg-[var(--surface-bg)] flex items-center justify-center mb-4">
            <Bell className="h-6 w-6 text-[var(--text-muted)]" />
          </div>
          <p className="text-sm font-medium text-[var(--text-primary)]">
            {tab === "unread" ? "All caught up!" : "No notifications yet"}
          </p>
        </div>
      ) : (
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-card)] overflow-hidden divide-y divide-[var(--border)]">
          {visible.map((item) => (
            <div
              key={item.id}
              onClick={() => handleClick(item)}
              className={cn(
                "flex items-start gap-3 px-5 py-4 cursor-pointer transition-colors hover:bg-[var(--surface-bg)]",
                !item.isRead && "bg-[var(--brand-primary)]/[0.03]",
              )}
            >
              <div className="mt-0.5 shrink-0">{typeIcon(item.type)}</div>

              <div className="flex-1 min-w-0">
                <p className={cn(
                  "text-sm text-[var(--text-primary)]",
                  !item.isRead && "font-semibold",
                )}>
                  {item.title}
                </p>
                {item.body && (
                  <p className="text-xs text-[var(--text-muted)] mt-0.5 line-clamp-2">{item.body}</p>
                )}
                <p className="text-xs text-[var(--text-muted)] mt-1">{timeAgo(item.createdAt)}</p>
              </div>

              {!item.isRead && (
                <span
                  className="mt-2 h-2 w-2 rounded-full shrink-0"
                  style={{ backgroundColor: "var(--brand-accent)" }}
                />
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

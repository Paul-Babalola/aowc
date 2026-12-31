"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Search, FolderKanban, Users, Lightbulb, BookOpen, GitBranch, X, Loader2 } from "lucide-react";

interface Result {
  id: string;
  label: string;
  sub?: string;
  href: string;
  type: "project" | "person" | "proposal" | "knowledge" | "workflow";
}

const TYPE_META = {
  project:   { icon: FolderKanban, color: "#4B006A", label: "Project" },
  person:    { icon: Users,        color: "#0EA5E9", label: "Person" },
  proposal:  { icon: Lightbulb,    color: "#D97706", label: "Proposal" },
  knowledge: { icon: BookOpen,     color: "#16A34A", label: "Knowledge" },
  workflow:  { icon: GitBranch,    color: "#7C3AED", label: "Workflow" },
};

export function SearchPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Result[]>([]);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (open) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setQuery("");
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setResults([]);
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSelected(0);
      const t = setTimeout(() => inputRef.current?.focus(), 50);
      return () => clearTimeout(t);
    }
  }, [open]);

  const search = useCallback(async (q: string) => {
    if (!q.trim()) { setResults([]); setSelected(0); return; }
    setLoading(true);
    try {
      const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`);
      if (res.ok) { setResults(await res.json()); setSelected(0); }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => search(query), 250);
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current); };
  }, [query, search]);

  function navigate(href: string) {
    router.push(href);
    onClose();
  }

  function handleKey(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") { e.preventDefault(); setSelected((s) => Math.min(s + 1, results.length - 1)); }
    if (e.key === "ArrowUp")   { e.preventDefault(); setSelected((s) => Math.max(s - 1, 0)); }
    if (e.key === "Enter" && results[selected]) navigate(results[selected].href);
    if (e.key === "Escape") onClose();
  }

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh]"
      style={{ background: "rgba(26,21,35,0.5)", backdropFilter: "blur(4px)" }}
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        className="w-full flex flex-col overflow-hidden"
        style={{
          maxWidth: 580,
          background: "var(--surface-card)",
          borderRadius: 16,
          border: "1px solid var(--border)",
          boxShadow: "0 24px 64px rgba(0,0,0,0.2)",
          maxHeight: "70vh",
        }}
      >
        {/* Input row */}
        <div className="flex items-center gap-3 px-4 py-3 border-b" style={{ borderColor: "var(--border)" }}>
          {loading
            ? <Loader2 className="h-4 w-4 animate-spin shrink-0" style={{ color: "var(--text-muted)" }} />
            : <Search className="h-4 w-4 shrink-0" style={{ color: "var(--text-muted)" }} />
          }
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKey}
            placeholder="Search projects, people, proposals, knowledge…"
            className="flex-1 bg-transparent text-sm outline-none"
            style={{ color: "var(--text-primary)" }}
          />
          {query && (
            <button onClick={() => setQuery("")} className="shrink-0" style={{ color: "var(--text-muted)" }}>
              <X className="h-4 w-4" />
            </button>
          )}
          <kbd className="hidden sm:inline-flex items-center rounded px-1.5 py-0.5 text-[11px] font-medium" style={{ background: "var(--surface-bg)", color: "var(--text-muted)", border: "1px solid var(--border)" }}>
            Esc
          </kbd>
        </div>

        {/* Results */}
        <div className="overflow-y-auto">
          {results.length === 0 && query.trim() && !loading && (
            <p className="py-10 text-center text-sm" style={{ color: "var(--text-muted)" }}>
              No results for &ldquo;{query}&rdquo;
            </p>
          )}

          {results.length === 0 && !query.trim() && (
            <p className="py-10 text-center text-sm" style={{ color: "var(--text-muted)" }}>
              Start typing to search…
            </p>
          )}

          {results.length > 0 && (
            <ul className="p-2">
              {results.map((r, i) => {
                const meta = TYPE_META[r.type];
                const Icon = meta.icon;
                return (
                  <li key={r.id}>
                    <button
                      className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors"
                      style={{ background: i === selected ? "var(--surface-hover)" : "transparent" }}
                      onMouseEnter={() => setSelected(i)}
                      onClick={() => navigate(r.href)}
                    >
                      <div
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                        style={{ background: `${meta.color}18` }}
                      >
                        <Icon style={{ width: 15, height: 15, color: meta.color }} strokeWidth={1.75} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium" style={{ color: "var(--text-primary)" }}>{r.label}</p>
                        {r.sub && <p className="text-xs" style={{ color: "var(--text-muted)" }}>{r.sub}</p>}
                      </div>
                      <span className="text-[11px] shrink-0" style={{ color: "var(--text-muted)" }}>{meta.label}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Footer hint */}
        {results.length > 0 && (
          <div className="flex items-center gap-4 px-4 py-2 border-t text-[11px]" style={{ borderColor: "var(--border)", color: "var(--text-muted)" }}>
            <span><kbd style={{ fontFamily: "inherit" }}>↑↓</kbd> navigate</span>
            <span><kbd style={{ fontFamily: "inherit" }}>↵</kbd> open</span>
            <span><kbd style={{ fontFamily: "inherit" }}>Esc</kbd> close</span>
          </div>
        )}
      </div>
    </div>
  );
}

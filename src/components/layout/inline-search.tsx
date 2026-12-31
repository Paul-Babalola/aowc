"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  Search,
  FolderKanban,
  Users,
  Lightbulb,
  BookOpen,
  GitBranch,
  X,
  Loader2,
} from "lucide-react";

interface Result {
  id: string;
  label: string;
  sub?: string;
  href: string;
  type: "project" | "person" | "proposal" | "knowledge" | "workflow";
}

const TYPE_META = {
  project: { icon: FolderKanban, color: "#4B006A", label: "Project" },
  person: { icon: Users, color: "#0EA5E9", label: "Person" },
  proposal: { icon: Lightbulb, color: "#D97706", label: "Proposal" },
  knowledge: { icon: BookOpen, color: "#16A34A", label: "Knowledge" },
  workflow: { icon: GitBranch, color: "#7C3AED", label: "Workflow" },
};

export function InlineSearch() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Result[]>([]);
  const [loading, setLoading] = useState(false);
  const [focused, setFocused] = useState(false);
  const [selected, setSelected] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const search = useCallback(async (q: string) => {
    if (!q.trim()) {
      setResults([]);
      setSelected(0);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`);
      if (res.ok) {
        setResults(await res.json());
        setSelected(0);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => search(query), 250);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [query, search]);

  // ⌘K / Ctrl+K focuses the inline input
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        inputRef.current?.focus();
      }
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  // Close dropdown on outside click
  useEffect(() => {
    function onPointerDown(e: PointerEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setFocused(false);
      }
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, []);

  function navigate(href: string) {
    router.push(href);
    setFocused(false);
    setQuery("");
    setResults([]);
    inputRef.current?.blur();
  }

  function handleKey(e: React.KeyboardEvent) {
    if (!focused) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelected((s) => Math.min(s + 1, results.length - 1));
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelected((s) => Math.max(s - 1, 0));
    }
    if (e.key === "Enter" && results[selected])
      navigate(results[selected].href);
    if (e.key === "Escape") {
      setFocused(false);
      inputRef.current?.blur();
    }
  }

  const showDropdown = focused && query.trim().length > 0;

  return (
    <div
      ref={containerRef}
      className="hidden sm:flex flex-1 justify-center px-4 relative"
    >
      <div
        className="flex items-center gap-2 rounded-full px-4 h-9 w-full max-w-[420px] transition-colors"
        style={{
          background: "var(--surface-bg)",
          border: "none",
        }}
      >
        {loading ? (
          <Loader2
            style={{
              width: 13,
              height: 13,
              flexShrink: 0,
              color: "var(--text-muted)",
            }}
            className="animate-spin"
          />
        ) : (
          <Search
            style={{
              width: 13,
              height: 13,
              flexShrink: 0,
              color: "var(--text-muted)",
            }}
          />
        )}
        <input
          ref={inputRef}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => setFocused(true)}
          onKeyDown={handleKey}
          placeholder="Search projects, people, proposals…"
          className="flex-1 bg-transparent text-[13px] outline-none min-w-0"
          style={{ color: "var(--text-primary)", outline: "none" }}
          aria-label="Search"
          aria-expanded={showDropdown}
          aria-haspopup="listbox"
          aria-controls="inline-search-listbox"
          role="combobox"
          aria-autocomplete="list"
        />
        {query ? (
          <button
            onClick={() => {
              setQuery("");
              setResults([]);
              inputRef.current?.focus();
            }}
            className="shrink-0"
            style={{ color: "var(--text-muted)" }}
            aria-label="Clear search"
          >
            <X style={{ width: 13, height: 13 }} />
          </button>
        ) : (
          <kbd
            className="hidden lg:inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[10px] font-medium shrink-0"
            style={{ background: "var(--border)", color: "var(--text-muted)" }}
          >
            ⌘K
          </kbd>
        )}
      </div>

      {showDropdown && (
        <div
          className="absolute top-[calc(100%+6px)] left-1/2 w-full max-w-[420px] overflow-hidden rounded-xl border shadow-lg z-50"
          style={{
            transform: "translateX(-50%)",
            background: "var(--surface-card)",
            borderColor: "var(--border)",
            boxShadow: "0 16px 48px rgba(0,0,0,0.15)",
          }}
          id="inline-search-listbox"
          role="listbox"
        >
          {results.length === 0 && !loading && (
            <p
              className="py-8 text-center text-sm"
              style={{ color: "var(--text-muted)" }}
            >
              No results for &ldquo;{query}&rdquo;
            </p>
          )}
          {loading && results.length === 0 && (
            <p
              className="py-8 text-center text-sm"
              style={{ color: "var(--text-muted)" }}
            >
              Searching…
            </p>
          )}
          {results.length > 0 && (
            <>
              <ul className="p-1.5 max-h-72 overflow-y-auto">
                {results.map((r, i) => {
                  const meta = TYPE_META[r.type];
                  const Icon = meta.icon;
                  return (
                    <li key={r.id} role="option" aria-selected={i === selected}>
                      <button
                        className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left transition-colors"
                        style={{
                          background:
                            i === selected
                              ? "var(--surface-hover)"
                              : "transparent",
                        }}
                        onMouseEnter={() => setSelected(i)}
                        onMouseDown={(e) => {
                          e.preventDefault();
                          navigate(r.href);
                        }}
                      >
                        <div
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg"
                          style={{ background: `${meta.color}18` }}
                        >
                          <Icon
                            style={{ width: 14, height: 14, color: meta.color }}
                            strokeWidth={1.75}
                          />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p
                            className="text-sm font-medium truncate"
                            style={{ color: "var(--text-primary)" }}
                          >
                            {r.label}
                          </p>
                          {r.sub && (
                            <p
                              className="text-xs truncate"
                              style={{ color: "var(--text-muted)" }}
                            >
                              {r.sub}
                            </p>
                          )}
                        </div>
                        <span
                          className="text-[11px] shrink-0"
                          style={{ color: "var(--text-muted)" }}
                        >
                          {meta.label}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
              <div
                className="flex items-center gap-4 px-4 py-2 border-t text-[11px]"
                style={{
                  borderColor: "var(--border)",
                  color: "var(--text-muted)",
                }}
              >
                <span>
                  <kbd style={{ fontFamily: "inherit" }}>↑↓</kbd> navigate
                </span>
                <span>
                  <kbd style={{ fontFamily: "inherit" }}>↵</kbd> open
                </span>
                <span>
                  <kbd style={{ fontFamily: "inherit" }}>Esc</kbd> close
                </span>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

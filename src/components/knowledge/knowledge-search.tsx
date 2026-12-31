"use client";

import { useRouter, usePathname } from "next/navigation";
import { Search } from "lucide-react";
import { useState, useEffect, useRef } from "react";

export function KnowledgeSearch({ defaultValue, classFilter }: { defaultValue: string; classFilter: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const [q, setQ] = useState(defaultValue);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      const params = new URLSearchParams();
      if (q.trim()) params.set("q", q.trim());
      if (classFilter && classFilter !== "all") params.set("classification", classFilter);
      router.push(`${pathname}?${params.toString()}`);
    }, 300);
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current); };
  }, [q, classFilter, pathname, router]);

  return (
    <div className="relative flex-1 max-w-sm">
      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4" style={{ color: "var(--text-muted)" }} />
      <input
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search articles…"
        className="w-full h-9 pl-9 pr-3 rounded-md border text-sm"
        style={{ borderColor: "var(--border)", color: "var(--text-primary)", backgroundColor: "var(--surface-card)" }}
      />
    </div>
  );
}

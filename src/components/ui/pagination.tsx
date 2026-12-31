"use client";

import React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

interface PaginationProps {
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
  maxVisible?: number;
  className?: string;
}

export function Pagination({
  page,
  pageSize,
  total,
  onPageChange,
  maxVisible = 5,
  className,
}: PaginationProps) {
  const totalPages = Math.ceil(total / pageSize);
  const start = (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, total);

  // Build visible page numbers
  const pageNumbers: number[] = [];
  let rangeStart = Math.max(1, page - Math.floor(maxVisible / 2));
  const rangeEnd = Math.min(totalPages, rangeStart + maxVisible - 1);
  if (rangeEnd - rangeStart < maxVisible - 1) {
    rangeStart = Math.max(1, rangeEnd - maxVisible + 1);
  }
  for (let i = rangeStart; i <= rangeEnd; i++) pageNumbers.push(i);

  if (totalPages <= 1) return null;

  return (
    <div className={cn("flex items-center justify-between mt-4 px-1", className)}>
      {/* Count */}
      <p style={{ fontSize: 13, color: "var(--text-muted)" }}>
        Showing {start}–{end} out of{" "}
        <span style={{ fontWeight: 500, color: "var(--text-primary)" }}>
          {total.toLocaleString()}
        </span>
      </p>

      {/* Controls */}
      <div className="flex items-center gap-1">
        <button
          onClick={() => onPageChange(page - 1)}
          disabled={page === 1}
          className="flex items-center gap-1 px-2 py-1 rounded-md text-[13px] transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
          style={{ color: "var(--text-secondary)", background: "none", border: "none", cursor: "pointer" }}
        >
          <ChevronLeft style={{ width: 14, height: 14 }} />
          Back
        </button>

        {pageNumbers.map((n) => (
          <button
            key={n}
            onClick={() => onPageChange(n)}
            className="flex items-center justify-center rounded-md text-[13px] transition-colors"
            style={{
              width: 32,
              height: 32,
              fontWeight: n === page ? 500 : 400,
              color: n === page ? "var(--text-primary)" : "var(--text-secondary)",
              border: n === page ? "1px solid var(--border-strong)" : "1px solid transparent",
              background: "none",
              cursor: "pointer",
            }}
          >
            {n}
          </button>
        ))}

        <button
          onClick={() => onPageChange(page + 1)}
          disabled={page === totalPages}
          className="flex items-center gap-1 px-2 py-1 rounded-md text-[13px] transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
          style={{ color: "var(--text-secondary)", background: "none", border: "none", cursor: "pointer" }}
        >
          Next
          <ChevronRight style={{ width: 14, height: 14 }} />
        </button>
      </div>
    </div>
  );
}

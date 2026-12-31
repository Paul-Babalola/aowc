"use client";

import React from "react";
import { Search, SlidersHorizontal, Download } from "lucide-react";
import { cn } from "@/lib/utils";

interface DataTableToolbarProps {
  searchPlaceholder?: string;
  searchValue?: string;
  onSearchChange?: (value: string) => void;
  activeFilterCount?: number;
  onFilterClick?: () => void;
  onExport?: () => void;
  columnsDropdown?: React.ReactNode;
  className?: string;
}

export function DataTableToolbar({
  searchPlaceholder = "Search here...",
  searchValue = "",
  onSearchChange,
  activeFilterCount = 0,
  onFilterClick,
  onExport,
  columnsDropdown,
  className,
}: DataTableToolbarProps) {
  return (
    <div className={cn("flex items-center gap-3 mb-3", className)}>
      {/* Columns toggle */}
      {columnsDropdown}

      {/* Search */}
      <div
        className="relative flex items-center rounded-full"
        style={{
          background: "var(--surface-bg)",
          border: "1px solid var(--border)",
          width: 280,
        }}
      >
        <Search
          style={{
            width: 13,
            height: 13,
            color: "var(--text-muted)",
            position: "absolute",
            left: 12,
            flexShrink: 0,
          }}
        />
        <input
          type="text"
          value={searchValue}
          onChange={(e) => onSearchChange?.(e.target.value)}
          placeholder={searchPlaceholder}
          className="w-full bg-transparent text-sm outline-none"
          style={{
            height: 34,
            paddingLeft: 32,
            paddingRight: 12,
            color: "var(--text-primary)",
            borderRadius: "var(--radius-full)",
          }}
        />
      </div>

      {/* Filter By */}
      <button
        className="btn btn-secondary btn-sm flex items-center gap-1.5"
        onClick={onFilterClick}
        style={{ borderRadius: "var(--radius-md)" }}
      >
        {activeFilterCount > 0 && (
          <span
            className="flex items-center justify-center rounded-full text-white"
            style={{
              width: 18,
              height: 18,
              fontSize: 10,
              fontWeight: 700,
              background: "var(--text-primary)",
              flexShrink: 0,
            }}
          >
            {activeFilterCount}
          </span>
        )}
        <SlidersHorizontal style={{ width: 13, height: 13 }} />
        Filter By
      </button>

      {/* Export — pushed right */}
      {onExport && (
        <button
          className="btn btn-secondary btn-sm flex items-center gap-1.5 ml-auto"
          onClick={onExport}
          style={{ borderRadius: "var(--radius-md)" }}
        >
          <Download style={{ width: 13, height: 13 }} />
          Export
        </button>
      )}
    </div>
  );
}

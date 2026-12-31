"use client";

import React from "react";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import * as Checkbox from "@radix-ui/react-checkbox";
import { ChevronDown, Check } from "lucide-react";

interface Column {
  key: string;
  label: string;
}

interface ColumnsDropdownProps {
  columns: Column[];
  visibleKeys: string[];
  onToggle: (key: string) => void;
}

export function ColumnsDropdown({ columns, visibleKeys, onToggle }: ColumnsDropdownProps) {
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button
          className="btn btn-secondary btn-sm flex items-center gap-1.5"
          style={{ borderRadius: "var(--radius-md)" }}
        >
          Columns
          <ChevronDown style={{ width: 12, height: 12, color: "var(--text-muted)" }} />
        </button>
      </DropdownMenu.Trigger>

      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="start"
          sideOffset={6}
          className="z-50 py-1 rounded-xl"
          style={{
            background: "var(--surface-card)",
            border: "1px solid var(--border)",
            boxShadow: "var(--shadow-dropdown)",
            minWidth: 200,
          }}
        >
          {columns.map((col, i) => {
            const checked = visibleKeys.includes(col.key);
            return (
              <div
                key={col.key}
                className="flex items-center gap-3 px-4 py-2.5 cursor-pointer transition-colors"
                style={{
                  borderBottom: i < columns.length - 1 ? "1px solid var(--border)" : "none",
                }}
                onClick={() => onToggle(col.key)}
                onMouseEnter={(e) => {
                  (e.currentTarget as HTMLElement).style.background = "var(--surface-hover)";
                }}
                onMouseLeave={(e) => {
                  (e.currentTarget as HTMLElement).style.background = "transparent";
                }}
              >
                <Checkbox.Root
                  checked={checked}
                  onCheckedChange={() => onToggle(col.key)}
                  className="flex items-center justify-center rounded"
                  style={{
                    width: 16,
                    height: 16,
                    flexShrink: 0,
                    background: checked ? "var(--brand-primary)" : "transparent",
                    border: `1.5px solid ${checked ? "var(--brand-primary)" : "var(--border-strong)"}`,
                  }}
                  onClick={(e) => e.stopPropagation()}
                >
                  <Checkbox.Indicator>
                    <Check style={{ width: 10, height: 10, color: "#fff" }} strokeWidth={3} />
                  </Checkbox.Indicator>
                </Checkbox.Root>
                <span className="text-sm" style={{ color: "var(--text-primary)" }}>
                  {col.label}
                </span>
              </div>
            );
          })}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

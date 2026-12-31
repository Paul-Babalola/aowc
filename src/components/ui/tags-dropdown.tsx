"use client";

import React, { useState } from "react";
import * as Checkbox from "@radix-ui/react-checkbox";
import { Search, Check, Pencil, Plus } from "lucide-react";
import { cn } from "@/lib/utils";

interface Tag {
  value: string;
  label: string;
}

interface TagsDropdownProps {
  tags: Tag[];
  selected: string[];
  onSelectionChange: (selected: string[]) => void;
  onAddTag?: (label: string) => void;
  onContinue: (selected: string[]) => void;
  onReset: () => void;
  className?: string;
}

export function TagsDropdown({
  tags,
  selected,
  onSelectionChange,
  onAddTag,
  onContinue,
  onReset,
  className,
}: TagsDropdownProps) {
  const [search, setSearch] = useState("");
  const [newTag, setNewTag] = useState("");

  const filtered = tags.filter((t) =>
    t.label.toLowerCase().includes(search.toLowerCase())
  );

  const allSelected = filtered.length > 0 && filtered.every((t) => selected.includes(t.value));

  const toggle = (value: string) => {
    onSelectionChange(
      selected.includes(value)
        ? selected.filter((v) => v !== value)
        : [...selected, value]
    );
  };

  const toggleAll = () => {
    if (allSelected) {
      onSelectionChange(selected.filter((v) => !filtered.map((t) => t.value).includes(v)));
    } else {
      const toAdd = filtered.map((t) => t.value).filter((v) => !selected.includes(v));
      onSelectionChange([...selected, ...toAdd]);
    }
  };

  const handleAddTag = () => {
    if (!newTag.trim()) return;
    onAddTag?.(newTag.trim());
    setNewTag("");
  };

  return (
    <div
      className={cn("flex flex-col overflow-hidden", className)}
      style={{
        width: 384,
        background: "var(--surface-card)",
        borderRadius: "var(--radius-xl)",
        border: "1px solid var(--border)",
        boxShadow: "var(--shadow-dropdown)",
      }}
    >
      {/* Search */}
      <div
        className="flex items-center gap-2 px-4"
        style={{ height: 44, borderBottom: "1px solid var(--border)" }}
      >
        <Search style={{ width: 14, height: 14, color: "var(--text-muted)", flexShrink: 0 }} />
        <input
          type="text"
          placeholder="Search for tags here..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="flex-1 bg-transparent text-sm outline-none"
          style={{ color: "var(--text-primary)" }}
        />
      </div>

      {/* Select All */}
      <div
        className="flex items-center gap-3 px-4 py-3 cursor-pointer transition-colors"
        style={{ borderBottom: "1px solid var(--border)" }}
        onClick={toggleAll}
        onMouseEnter={(e) => {
          (e.currentTarget as HTMLElement).style.background = "var(--surface-hover)";
        }}
        onMouseLeave={(e) => {
          (e.currentTarget as HTMLElement).style.background = "transparent";
        }}
      >
        <Checkbox.Root
          checked={allSelected}
          className="flex items-center justify-center rounded"
          style={{
            width: 16,
            height: 16,
            flexShrink: 0,
            background: allSelected ? "var(--brand-primary)" : "transparent",
            border: `1.5px solid ${allSelected ? "var(--brand-primary)" : "var(--border-strong)"}`,
          }}
          onClick={(e) => e.stopPropagation()}
        >
          <Checkbox.Indicator>
            <Check style={{ width: 10, height: 10, color: "#fff" }} strokeWidth={3} />
          </Checkbox.Indicator>
        </Checkbox.Root>
        <span className="text-sm" style={{ color: "var(--text-primary)" }}>Select All</span>
      </div>

      {/* Tag items */}
      <div className="overflow-y-auto" style={{ maxHeight: 240 }}>
        {filtered.map((tag) => {
          const checked = selected.includes(tag.value);
          return (
            <div
              key={tag.value}
              className="flex items-center gap-3 px-4 py-3 cursor-pointer transition-colors"
              style={{ borderBottom: "1px solid var(--border)" }}
              onClick={() => toggle(tag.value)}
              onMouseEnter={(e) => {
                (e.currentTarget as HTMLElement).style.background = "var(--surface-hover)";
              }}
              onMouseLeave={(e) => {
                (e.currentTarget as HTMLElement).style.background = "transparent";
              }}
            >
              <Checkbox.Root
                checked={checked}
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
              <span className="text-sm" style={{ color: "var(--text-primary)" }}>{tag.label}</span>
            </div>
          );
        })}
      </div>

      {/* New tag input */}
      {onAddTag && (
        <div
          className="flex items-center gap-2 px-4 py-3"
          style={{ borderTop: "1px solid var(--border)" }}
        >
          <Pencil style={{ width: 14, height: 14, color: "var(--brand-primary)", flexShrink: 0 }} />
          <input
            type="text"
            placeholder="Enter tag name"
            value={newTag}
            onChange={(e) => setNewTag(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") handleAddTag(); }}
            className="flex-1 bg-transparent text-sm outline-none"
            style={{ color: "var(--text-primary)" }}
          />
          <button
            onClick={handleAddTag}
            className="flex items-center gap-1 text-sm font-medium transition-opacity"
            style={{ color: "var(--brand-primary)", background: "none", border: "none", cursor: "pointer", flexShrink: 0 }}
          >
            <Plus style={{ width: 13, height: 13 }} />
            Add to list
          </button>
        </div>
      )}

      {/* Footer buttons */}
      <div
        className="flex items-center gap-3 px-4 py-3"
        style={{ borderTop: "1px solid var(--border)" }}
      >
        <button
          onClick={onReset}
          className="btn btn-secondary flex-1"
          style={{ borderRadius: "var(--radius-md)", justifyContent: "center" }}
        >
          Reset
        </button>
        <button
          onClick={() => onContinue(selected)}
          className="btn btn-primary flex-1"
          style={{
            borderRadius: "var(--radius-md)",
            justifyContent: "center",
            background: "var(--brand-primary)",
          }}
        >
          Continue{selected.length > 0 ? ` (${selected.length})` : ""}
        </button>
      </div>
    </div>
  );
}

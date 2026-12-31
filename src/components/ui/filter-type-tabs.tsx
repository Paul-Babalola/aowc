"use client";

import React from "react";
import { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface FilterTab {
  label: string;
  count?: number;
  icon?: LucideIcon;
}

interface FilterTypeTabsProps {
  tabs: FilterTab[];
  activeIndex: number;
  onChange: (index: number) => void;
  className?: string;
}

export function FilterTypeTabs({
  tabs,
  activeIndex,
  onChange,
  className,
}: FilterTypeTabsProps) {
  return (
    <div className={cn("flex items-center gap-5 mb-4", className)}>
      {tabs.map((tab, i) => {
        const active = i === activeIndex;
        const Icon = tab.icon;
        return (
          <button
            key={i}
            onClick={() => onChange(i)}
            className={cn(
              "flex items-center gap-1.5 text-sm cursor-pointer transition-all",
              active
                ? "px-2.5 py-1 rounded-md font-medium border"
                : "px-1 py-1"
            )}
            style={{
              color: active ? "var(--brand-primary)" : "var(--text-secondary)",
              borderColor: active ? "var(--brand-primary)" : "transparent",
              background: "transparent",
            }}
          >
            {Icon && (
              <Icon style={{ width: 14, height: 14 }} strokeWidth={1.75} />
            )}
            <span>
              {tab.label}
              {tab.count !== undefined && ` (${tab.count})`}
            </span>
          </button>
        );
      })}
    </div>
  );
}

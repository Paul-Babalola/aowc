"use client";

import React from "react";
import * as RadixTabs from "@radix-ui/react-tabs";
import { cn } from "@/lib/utils";

interface TabNavItem {
  value: string;
  label: string;
}

interface TabNavProps {
  tabs: TabNavItem[];
  defaultValue?: string;
  value?: string;
  onValueChange?: (value: string) => void;
  children?: React.ReactNode;
  className?: string;
}

export function TabNav({
  tabs,
  defaultValue,
  value,
  onValueChange,
  children,
  className,
}: TabNavProps) {
  return (
    <RadixTabs.Root
      defaultValue={defaultValue ?? tabs[0]?.value}
      value={value}
      onValueChange={onValueChange}
      className={cn("w-full", className)}
    >
      <RadixTabs.List
        className="flex"
        style={{ borderBottom: "1px solid var(--border)", marginBottom: 24, gap: 0 }}
      >
        {tabs.map((tab) => (
          <RadixTabs.Trigger
            key={tab.value}
            value={tab.value}
            className={cn(
              "pb-2.5 text-sm cursor-pointer transition-all outline-none",
              "data-[state=active]:text-[var(--text-primary)] data-[state=active]:font-semibold",
              "data-[state=active]:border-b-2 data-[state=active]:border-[var(--brand-primary)]",
              "data-[state=inactive]:text-[var(--text-muted)] data-[state=inactive]:border-b-2 data-[state=inactive]:border-transparent",
            )}
            style={{ marginRight: 24, marginBottom: -1, background: "none", border: "none", paddingBottom: 10 }}
          >
            {tab.label}
          </RadixTabs.Trigger>
        ))}
      </RadixTabs.List>
      {children}
    </RadixTabs.Root>
  );
}

export const TabPanel = RadixTabs.Content;

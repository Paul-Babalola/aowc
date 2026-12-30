"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  FolderKanban,
  GitBranch,
  Users,
  Lightbulb,
  BarChart3,
  Settings,
  ChevronLeft,
  ChevronRight,
  Building2,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface NavItem {
  label: string;
  href: string;
  icon: React.ElementType;
  permission?: string;
}

const NAV_ITEMS: NavItem[] = [
  { label: "Overview",   href: "/dashboard",   icon: LayoutDashboard },
  { label: "Projects",   href: "/projects",    icon: FolderKanban },
  { label: "Workflows",  href: "/workflows",   icon: GitBranch },
  { label: "People",     href: "/people",      icon: Users },
  { label: "Proposals",  href: "/proposals",   icon: Lightbulb },
  { label: "Reports",    href: "/reports",     icon: BarChart3 },
  { label: "Settings",   href: "/settings",    icon: Settings },
];

interface SidebarProps {
  orgName?: string;
  orgSlug?: string;
}

export function Sidebar({ orgName = "Organization", orgSlug }: SidebarProps) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);

  return (
    <aside
      className={cn(
        "fixed left-0 top-0 z-30 flex h-full flex-col border-r border-[var(--border)] bg-[var(--brand-primary)] transition-all duration-200",
        collapsed ? "w-16" : "w-60",
      )}
    >
      {/* Logo / org name */}
      <div className="flex h-14 items-center gap-2 border-b border-white/10 px-4">
        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[var(--brand-accent)]">
          <Building2 className="h-4 w-4 text-[var(--brand-primary)]" strokeWidth={2.5} />
        </div>
        {!collapsed && (
          <span className="truncate text-sm font-semibold text-white">{orgName}</span>
        )}
      </div>

      {/* Nav items */}
      <nav className="flex-1 overflow-y-auto py-3">
        {NAV_ITEMS.map((item) => {
          const isActive =
            item.href === "/dashboard"
              ? pathname === "/dashboard" || pathname === "/"
              : pathname.startsWith(item.href);

          return (
            <Link
              key={item.href}
              href={item.href}
              title={collapsed ? item.label : undefined}
              className={cn(
                "group relative mx-2 my-0.5 flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors",
                isActive
                  ? "bg-white/15 text-white"
                  : "text-white/70 hover:bg-white/10 hover:text-white",
                collapsed && "justify-center px-0",
              )}
            >
              <item.icon
                className={cn("h-4 w-4 shrink-0", isActive && "text-[var(--brand-accent)]")}
                strokeWidth={isActive ? 2.5 : 2}
              />
              {!collapsed && <span>{item.label}</span>}
              {isActive && (
                <span
                  aria-hidden
                  className="absolute right-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-l-full bg-[var(--brand-accent)]"
                />
              )}
            </Link>
          );
        })}
      </nav>

      {/* Collapse toggle */}
      <div className="border-t border-white/10 p-2">
        <button
          onClick={() => setCollapsed((c) => !c)}
          className="flex w-full items-center justify-center rounded-lg p-2 text-white/60 hover:bg-white/10 hover:text-white transition-colors"
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
        </button>
      </div>
    </aside>
  );
}

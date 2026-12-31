"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  FolderKanban,
  GitBranch,
  Users,
  Lightbulb,
  BarChart3,
  Settings,
  BookOpen,
  Bell,
  ChevronRight,
  ChevronLeft,
  ChevronsUpDown,
  Check,
  CheckSquare,
  Target,
  Layers,
  Clock,
  Receipt,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useSidebar } from "@/lib/sidebar-context";
import { useLocale } from "@/lib/locale-context";
import { t } from "@/lib/i18n";

interface NavItem {
  label: string;
  labelKey?: Parameters<typeof t>[0];
  href: string;
  icon: React.ElementType;
}

interface NavSection {
  label: string;
  items: NavItem[];
}

const NAV_SECTIONS: NavSection[] = [
  {
    label: "WORKSPACE",
    items: [
      { label: "Overview", labelKey: "nav.dashboard", href: "/dashboard", icon: LayoutDashboard },
      { label: "My Work", href: "/my-work", icon: CheckSquare },
      { label: "Projects", labelKey: "nav.projects", href: "/projects", icon: FolderKanban },
      { label: "Workflows", labelKey: "nav.workflows", href: "/workflows", icon: GitBranch },
      { label: "Objectives", href: "/objectives", icon: Target },
      { label: "Initiatives", href: "/initiatives", icon: Layers },
    ],
  },
  {
    label: "COLLABORATION",
    items: [
      { label: "People", labelKey: "nav.people", href: "/people", icon: Users },
      { label: "Proposals", labelKey: "nav.proposals", href: "/proposals", icon: Lightbulb },
      { label: "Knowledge", labelKey: "nav.knowledge", href: "/knowledge", icon: BookOpen },
    ],
  },
  {
    label: "ANALYTICS",
    items: [
      { label: "Reports", labelKey: "nav.reports", href: "/reports", icon: BarChart3 },
      { label: "Timesheets", href: "/timesheets", icon: Clock },
      { label: "Expenses", href: "/expenses", icon: Receipt },
    ],
  },
  {
    label: "SYSTEM",
    items: [
      { label: "Notifications", labelKey: "nav.notifications", href: "/notifications", icon: Bell },
      { label: "Settings", labelKey: "nav.settings", href: "/settings", icon: Settings },
    ],
  },
];

interface OrgEntry {
  id: string;
  name: string;
  slug: string;
  role: string;
}

function OrgSwitcher({ orgName, orgSlug }: { orgName: string; orgSlug?: string }) {
  const router = useRouter();
  const [orgs, setOrgs] = useState<OrgEntry[]>([]);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch("/api/me/orgs")
      .then((r) => r.json())
      .then((d) => setOrgs(d.orgs ?? []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  async function switchOrg(slug: string) {
    setOpen(false);
    if (slug === orgSlug) return;
    await fetch("/api/auth/switch-org", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ slug }),
    });
    router.refresh();
  }

  if (orgs.length <= 1) return null;

  return (
    <div ref={ref} style={{ position: "relative" }}>
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center gap-2 rounded-md px-2 py-1 transition-colors hover:bg-[var(--surface-hover)]"
        style={{ background: "transparent", border: "none", cursor: "pointer" }}
      >
        <span
          className="flex-1 truncate text-left text-[12px]"
          style={{ color: "var(--text-secondary)" }}
        >
          {orgName}
        </span>
        <ChevronsUpDown style={{ width: 12, height: 12, color: "var(--text-muted)", flexShrink: 0 }} />
      </button>
      {open && (
        <div
          className="absolute left-0 z-50 rounded-lg shadow-lg"
          style={{
            top: "calc(100% + 4px)",
            minWidth: 180,
            background: "var(--surface-raised)",
            border: "1px solid var(--border)",
            padding: "4px",
          }}
        >
          {orgs.map((o) => (
            <button
              key={o.slug}
              onClick={() => switchOrg(o.slug)}
              className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left transition-colors hover:bg-[var(--surface-hover)]"
              style={{ background: "transparent", border: "none", cursor: "pointer" }}
            >
              <span className="flex-1 truncate text-[13px]" style={{ color: "var(--text-primary)" }}>
                {o.name}
              </span>
              <span className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                {o.role}
              </span>
              {o.slug === orgSlug && (
                <Check style={{ width: 12, height: 12, color: "var(--status-success)", flexShrink: 0 }} />
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

interface SidebarProps {
  orgName?: string;
  orgSlug?: string;
}

export function Sidebar({ orgName = "Organization", orgSlug }: SidebarProps) {
  const pathname = usePathname();
  const { collapsed, toggle, mobileOpen, setMobileOpen } = useSidebar();
  const locale = useLocale();

  const isActive = (href: string) =>
    href === "/dashboard"
      ? pathname === "/dashboard" || pathname === "/"
      : pathname.startsWith(href);

  return (
    <>
      {/* Mobile backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-20 bg-black/40 md:hidden"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        className={cn(
          "fixed left-0 top-0 z-30 flex h-full flex-col border-r",
          "transition-transform duration-200",
          mobileOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0",
        )}
        style={{
          width: collapsed ? "var(--sidebar-collapsed-width)" : "var(--sidebar-width)",
          background: "var(--sidebar-bg)",
          borderColor: "var(--border)",
          borderRight: "1px solid var(--border)",
          borderLeft: "3px solid var(--brand-primary)",
        }}
      >
        {/* Logo area */}
        <div
          className="flex shrink-0 items-center gap-2.5"
          style={{
            height: 80,
            padding: collapsed ? "0 14px" : "0 20px",
            borderColor: "var(--border)",
          }}
        >
          <div
            className="flex shrink-0 items-center justify-center rounded-lg"
            style={{ width: 32, height: 32, background: "var(--brand-accent)" }}
          >
            <span style={{ fontSize: 18, fontWeight: 800, color: "var(--brand-primary)", lineHeight: 1 }}>
              *
            </span>
          </div>
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <p
                className="truncate text-[13px] leading-tight"
                style={{ fontWeight: 700, color: "var(--text-primary)" }}
              >
                {orgName}
              </p>
              <OrgSwitcher orgName={orgName} orgSlug={orgSlug} />
            </div>
          )}
        </div>

        {/* Nav */}
        <nav
          className="flex-1 overflow-y-auto"
          style={{ padding: collapsed ? "16px 8px" : "16px 16px" }}
        >
          {NAV_SECTIONS.map((section, si) => (
            <div key={section.label} style={{ marginBottom: si < NAV_SECTIONS.length - 1 ? 16 : 0 }}>
              {!collapsed && (
                <p
                  className="mb-1 px-1"
                  style={{
                    fontSize: "var(--nav-section-label-size)",
                    fontWeight: 600,
                    letterSpacing: "0.07em",
                    color: "var(--text-muted)",
                    textTransform: "uppercase",
                  }}
                >
                  {section.label}
                </p>
              )}
              <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                {section.items.map((item) => {
                  const active = isActive(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      title={collapsed ? item.label : undefined}
                      onClick={() => setMobileOpen(false)}
                      className={cn(
                        "flex items-center transition-colors hover:bg-[var(--surface-hover)]",
                        active && "bg-[var(--surface-hover)]",
                      )}
                      style={{
                        height: 38,
                        borderRadius: 8,
                        padding: "0 10px",
                        gap: 10,
                        color: active ? "var(--text-primary)" : "var(--text-secondary)",
                        textDecoration: "none",
                      }}
                    >
                      <item.icon
                        style={{
                          width: 16,
                          height: 16,
                          flexShrink: 0,
                          strokeWidth: active ? 2.25 : 1.75,
                          color: active ? "var(--text-primary)" : "var(--text-muted)",
                        }}
                      />
                      {!collapsed && (
                        <>
                          <span
                            className="flex-1 truncate"
                            style={{ fontSize: 13.5, fontWeight: active ? 500 : 400 }}
                          >
                            {item.labelKey ? t(item.labelKey, locale) : item.label}
                          </span>
                          <ChevronRight
                            style={{
                              width: 13,
                              height: 13,
                              flexShrink: 0,
                              color: "var(--text-muted)",
                              opacity: active ? 0.6 : 0.4,
                            }}
                          />
                        </>
                      )}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Collapse toggle */}
        <div className="shrink-0 border-t" style={{ padding: "8px", borderColor: "var(--border)" }}>
          <button
            onClick={toggle}
            className="flex w-full items-center rounded-lg p-2 transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]"
            style={{
              justifyContent: collapsed ? "center" : "flex-end",
              color: "var(--text-muted)",
              background: "transparent",
            }}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? (
              <ChevronRight style={{ width: 14, height: 14 }} />
            ) : (
              <ChevronLeft style={{ width: 14, height: 14 }} />
            )}
          </button>
        </div>
      </aside>
    </>
  );
}

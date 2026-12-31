"use client";

import React from "react";
import Link from "next/link";
import { Bell, LogOut, ChevronDown, Menu } from "lucide-react";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { initials } from "@/lib/utils";
import { LocaleSwitcher } from "./locale-switcher";
import { InlineSearch } from "./inline-search";
import { useSidebar } from "@/lib/sidebar-context";

interface TopbarProps {
  userName?: string;
  userEmail?: string;
  userAvatarUrl?: string | null;
  userRole?: string;
  locale?: string;
  breadcrumbs?: { label: string; href?: string }[];
  onLogout?: () => void;
  unreadNotifications?: number;
  sidebarCollapsed?: boolean;
  sidebarWidth?: number;
}

export function Topbar({
  userName,
  userEmail,
  userAvatarUrl,
  userRole,
  locale = "en",
  breadcrumbs = [],
  onLogout,
  unreadNotifications = 0,
  sidebarWidth,
}: TopbarProps) {
  const initStr = initials(userName ?? userEmail ?? "?");
  const { setMobileOpen } = useSidebar();

  const safeAvatarUrl =
    userAvatarUrl?.startsWith("https://") || userAvatarUrl?.startsWith("/")
      ? userAvatarUrl
      : undefined;

  return (
    <header
      className="fixed top-0 z-20 flex items-center gap-3 px-5"
      style={{
        left: sidebarWidth ?? 248,
        right: 0,
        height: "var(--topbar-height)",
        background: "var(--surface-card)",
        borderColor: "var(--border)",
        transition: "left 200ms ease",
      }}
    >
      {/* Mobile hamburger */}
      <button
        className="md:hidden flex items-center justify-center rounded-lg transition-colors hover:bg-[var(--surface-hover)]"
        style={{ width: 36, height: 36, color: "var(--text-muted)", flexShrink: 0 }}
        onClick={() => setMobileOpen(true)}
        aria-label="Open navigation"
      >
        <Menu style={{ width: 18, height: 18 }} />
      </button>

      {/* Breadcrumbs / page title */}
      <div className="flex flex-1 items-center gap-1.5 min-w-0">
        {breadcrumbs.length > 0
          ? breadcrumbs.map((crumb, i) => (
              <React.Fragment key={i}>
                {i > 0 && (
                  <span style={{ color: "var(--border-strong)", fontSize: 13 }}>/</span>
                )}
                {crumb.href ? (
                  <Link
                    href={crumb.href}
                    className="text-[13px] transition-colors"
                    style={{ color: "var(--text-muted)" }}
                  >
                    {crumb.label}
                  </Link>
                ) : (
                  <span
                    className="text-[13px] font-medium truncate"
                    style={{ color: "var(--text-primary)" }}
                  >
                    {crumb.label}
                  </span>
                )}
              </React.Fragment>
            ))
          : null}
      </div>

      {/* Search — inline with dropdown */}
      <InlineSearch />

      {/* Locale switcher */}
      <span className="hidden sm:block">
        <LocaleSwitcher currentLocale={locale} />
      </span>

      {/* Notifications bell */}
      <Link
        href="/notifications"
        className="relative flex items-center justify-center rounded-lg transition-colors hover:bg-[var(--surface-hover)]"
        style={{ width: 36, height: 36, color: "var(--text-muted)" }}
        aria-label="Notifications"
      >
        <Bell style={{ width: 16, height: 16 }} />
        {unreadNotifications > 0 && (
          <span
            className="absolute top-1 right-1 flex items-center justify-center rounded-full text-white"
            style={{
              width: 16,
              height: 16,
              fontSize: 9,
              fontWeight: 700,
              background: "var(--brand-primary)",
            }}
          >
            {unreadNotifications > 9 ? "9+" : unreadNotifications}
          </span>
        )}
      </Link>

      {/* Divider */}
      <div className="h-6 w-px" style={{ background: "var(--border)" }} aria-hidden />

      {/* User menu */}
      <DropdownMenu.Root>
        <DropdownMenu.Trigger asChild>
          <button
            className="flex items-center gap-2 rounded-lg px-2 py-1.5 transition-colors focus-visible:outline-none hover:bg-[var(--surface-hover)]"
            style={{ color: "var(--text-primary)" }}
            aria-label="User menu"
          >
            {/* Avatar circle */}
            <div
              className="flex shrink-0 items-center justify-center rounded-full text-white overflow-hidden"
              style={{
                width: 30,
                height: 30,
                fontSize: 11,
                fontWeight: 600,
                background: "var(--brand-primary)",
              }}
            >
              {safeAvatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={safeAvatarUrl}
                  alt={userName ?? userEmail ?? ""}
                  className="w-full h-full rounded-full object-cover"
                />
              ) : (
                initStr
              )}
            </div>

            <div className="hidden sm:block text-left">
              <p
                className="text-[13px] leading-tight truncate max-w-[120px]"
                style={{ fontWeight: 600, color: "var(--text-primary)" }}
              >
                {userName ?? userEmail}
              </p>
              <p
                className="text-[11px] leading-tight truncate max-w-[120px]"
                style={{ color: "var(--text-muted)" }}
              >
                {userRole ?? "Member"}
              </p>
            </div>
            <ChevronDown
              className="hidden sm:block"
              style={{ width: 12, height: 12, color: "var(--text-muted)" }}
            />
          </button>
        </DropdownMenu.Trigger>

        <DropdownMenu.Portal>
          <DropdownMenu.Content
            align="end"
            sideOffset={8}
            className="z-50 w-56 rounded-xl p-1 shadow-lg border"
            style={{ background: "var(--surface-card)", borderColor: "var(--border)" }}
          >
            <div className="px-3 py-2.5">
              <p
                className="text-[13px] font-medium truncate"
                style={{ color: "var(--text-primary)" }}
              >
                {userName ?? "User"}
              </p>
              <p className="text-[11.5px] truncate" style={{ color: "var(--text-muted)" }}>
                {userEmail}
              </p>
            </div>
            <div className="my-1 h-px" style={{ background: "var(--border)" }} />
            <DropdownMenu.Item
              className="flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-[13px] outline-none transition-colors data-[highlighted]:bg-[var(--status-danger-bg)]"
              style={{ color: "var(--status-danger)" }}
              onSelect={onLogout}
            >
              <LogOut style={{ width: 14, height: 14 }} />
              Sign out
            </DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
    </header>
  );
}

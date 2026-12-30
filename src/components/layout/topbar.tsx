"use client";

import React from "react";
import Link from "next/link";
import { Bell, Search, LogOut, ChevronDown } from "lucide-react";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { cn, initials } from "@/lib/utils";

interface TopbarProps {
  userName?: string;
  userEmail?: string;
  userAvatarUrl?: string | null;
  breadcrumbs?: { label: string; href?: string }[];
  onLogout?: () => void;
  unreadNotifications?: number;
}

export function Topbar({
  userName,
  userEmail,
  userAvatarUrl,
  breadcrumbs = [],
  onLogout,
  unreadNotifications = 0,
}: TopbarProps) {
  return (
    <header className="fixed left-60 right-0 top-0 z-20 flex h-14 items-center gap-3 border-b border-[var(--border)] bg-[var(--surface-card)] px-5">
      {/* Breadcrumbs */}
      <div className="flex flex-1 items-center gap-1 text-sm">
        {breadcrumbs.map((crumb, i) => (
          <React.Fragment key={i}>
            {i > 0 && (
              <span className="text-[var(--text-muted)] select-none">/</span>
            )}
            {crumb.href ? (
              <a
                href={crumb.href}
                className="text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
              >
                {crumb.label}
              </a>
            ) : (
              <span className="font-medium text-[var(--text-primary)]">{crumb.label}</span>
            )}
          </React.Fragment>
        ))}
      </div>

      {/* Search */}
      <button
        className="hidden items-center gap-2 rounded-md border border-[var(--border)] bg-[var(--surface-bg)] px-3 py-1.5 text-sm text-[var(--text-muted)] transition-colors hover:border-[var(--text-muted)] sm:flex"
        aria-label="Search"
      >
        <Search className="h-3.5 w-3.5" />
        <span>Search…</span>
        <kbd className="ml-4 rounded bg-[var(--border)] px-1 py-0.5 text-xs">⌘K</kbd>
      </button>

      {/* Notifications */}
      <Button variant="ghost" size="icon" className="relative" aria-label="Notifications" asChild>
        <Link href="/notifications">
          <Bell className="h-4 w-4" />
          {unreadNotifications > 0 && (
            <span className="absolute right-1.5 top-1.5 flex h-4 w-4 items-center justify-center rounded-full text-[9px] font-bold text-white" style={{ backgroundColor: "var(--brand-primary)" }}>
              {unreadNotifications > 9 ? "9+" : unreadNotifications}
            </span>
          )}
        </Link>
      </Button>

      {/* User menu */}
      <DropdownMenu.Root>
        <DropdownMenu.Trigger asChild>
          <button
            className="flex items-center gap-2 rounded-lg px-2 py-1 hover:bg-[var(--surface-bg)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)]"
            aria-label="User menu"
          >
            <Avatar className="h-7 w-7">
              {userAvatarUrl && <AvatarImage src={userAvatarUrl} alt={userName ?? userEmail ?? ""} />}
              <AvatarFallback>
                {initials(userName ?? userEmail ?? "?")}
              </AvatarFallback>
            </Avatar>
            <span className="hidden text-sm font-medium text-[var(--text-primary)] sm:block">
              {userName ?? userEmail}
            </span>
            <ChevronDown className="hidden h-3 w-3 text-[var(--text-muted)] sm:block" />
          </button>
        </DropdownMenu.Trigger>

        <DropdownMenu.Portal>
          <DropdownMenu.Content
            align="end"
            sideOffset={8}
            className="z-50 w-52 rounded-xl border border-[var(--border)] bg-[var(--surface-card)] p-1 shadow-lg"
          >
            <div className="px-3 py-2">
              <p className="truncate text-sm font-medium text-[var(--text-primary)]">
                {userName ?? "User"}
              </p>
              <p className="truncate text-xs text-[var(--text-muted)]">{userEmail}</p>
            </div>
            <DropdownMenu.Separator className="my-1 h-px bg-[var(--border)]" />
            <DropdownMenu.Item
              className="flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-sm text-[var(--status-danger)] outline-none hover:bg-[var(--surface-bg)]"
              onSelect={onLogout}
            >
              <LogOut className="h-4 w-4" />
              Sign out
            </DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
    </header>
  );
}

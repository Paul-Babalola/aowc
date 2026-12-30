"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { Sidebar } from "./sidebar";
import { Topbar } from "./topbar";

interface AppShellProps {
  children: React.ReactNode;
  userName?: string;
  userEmail?: string;
  userAvatarUrl?: string | null;
  orgName?: string;
  orgSlug?: string;
  breadcrumbs?: { label: string; href?: string }[];
  unreadNotifications?: number;
}

export function AppShell({
  children,
  userName,
  userEmail,
  userAvatarUrl,
  orgName,
  orgSlug,
  breadcrumbs,
  unreadNotifications = 0,
}: AppShellProps) {
  const router = useRouter();

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="min-h-screen bg-[var(--surface-bg)]">
      <Sidebar orgName={orgName} orgSlug={orgSlug} />
      <Topbar
        userName={userName}
        userEmail={userEmail}
        userAvatarUrl={userAvatarUrl}
        breadcrumbs={breadcrumbs}
        onLogout={handleLogout}
        unreadNotifications={unreadNotifications}
      />
      {/* Main content area */}
      <main className="ml-60 mt-14 min-h-[calc(100vh-56px)] p-6">
        {children}
      </main>
    </div>
  );
}

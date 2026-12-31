"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Sidebar } from "./sidebar";
import { Topbar } from "./topbar";
import { SidebarProvider, useSidebar } from "@/lib/sidebar-context";
import { LocaleProvider } from "@/lib/locale-context";

interface AppShellProps {
  children: React.ReactNode;
  userName?: string;
  userEmail?: string;
  userAvatarUrl?: string | null;
  userRole?: string;
  orgName?: string;
  orgSlug?: string;
  locale?: string;
  breadcrumbs?: { label: string; href?: string }[];
  unreadNotifications?: number;
}

function ShellInner({
  children,
  userName,
  userEmail,
  userAvatarUrl,
  userRole,
  orgName,
  orgSlug,
  locale = "en",
  breadcrumbs,
  unreadNotifications = 0,
}: AppShellProps) {
  const router = useRouter();
  const { collapsed } = useSidebar();

  // On mobile the sidebar is a drawer — main content fills the full width
  const [isMobile, setIsMobile] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  const sidebarW = isMobile ? 0 : collapsed ? 60 : 220;

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <LocaleProvider locale={locale}>
      <div className="min-h-screen" style={{ background: "var(--surface-bg)" }}>
        <Sidebar orgName={orgName} orgSlug={orgSlug} />
        <Topbar
          userName={userName}
          userEmail={userEmail}
          userAvatarUrl={userAvatarUrl}
          userRole={userRole}
          locale={locale}
          breadcrumbs={breadcrumbs}
          onLogout={handleLogout}
          unreadNotifications={unreadNotifications}
          sidebarWidth={sidebarW}
        />
        <main
          className="main-content"
          style={{
            marginLeft: sidebarW,
            marginTop: "var(--topbar-height)",
            minHeight: "calc(100vh - var(--topbar-height))",
            transition: "margin-left 200ms ease",
          }}
        >
          {children}
        </main>
      </div>
    </LocaleProvider>
  );
}

export function AppShell(props: AppShellProps) {
  return (
    <SidebarProvider>
      <ShellInner {...props} />
    </SidebarProvider>
  );
}

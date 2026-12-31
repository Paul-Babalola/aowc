"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Building2, Shield, Database, Tags, MessageSquare, ScrollText, KeyRound, Download, Bell, Lock, Puzzle, CalendarClock } from "lucide-react";

const NAV = [
  { href: "/settings/organization",        label: "Organization",          icon: Building2    },
  { href: "/settings/roles",               label: "Roles",                 icon: Shield       },
  { href: "/settings/retention",           label: "Retention",             icon: Database     },
  { href: "/settings/task-statuses",       label: "Task Statuses",         icon: Tags         },
  { href: "/settings/slack",               label: "Slack",                 icon: MessageSquare},
  { href: "/settings/sso",                 label: "SSO",                   icon: Lock         },
  { href: "/settings/integrations",        label: "Integrations",          icon: Puzzle       },
  { href: "/settings/access-requests",     label: "Access Requests",       icon: KeyRound     },
  { href: "/settings/audit",               label: "Audit Log",             icon: ScrollText   },
  { href: "/settings/export",              label: "Data Export",           icon: Download     },
  { href: "/settings/notifications",       label: "Notification Prefs",    icon: Bell         },
  { href: "/settings/work-calendars",      label: "Work Calendars",         icon: CalendarClock },
];

export function SettingsNav() {
  const pathname = usePathname();
  return (
    <nav className="w-48 shrink-0 space-y-0.5">
      {NAV.map(({ href, label, icon: Icon }) => {
        const active = pathname === href;
        return (
          <Link
            key={href}
            href={href}
            className={`flex items-center gap-2.5 px-3 h-9 rounded-lg text-sm transition-colors ${
              active
                ? "bg-[var(--brand-primary)] text-white font-medium"
                : "text-[var(--text-muted)] hover:bg-[var(--surface-bg)] hover:text-[var(--text-primary)]"
            }`}
          >
            <Icon className="h-4 w-4 shrink-0" />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

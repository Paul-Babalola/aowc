"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function PeopleTabNav() {
  const pathname = usePathname();
  const tabs = [
    { label: "Members", href: "/people" },
    { label: "Workload", href: "/people/workload" },
  ];
  return (
    <div className="flex gap-1 border-b border-[var(--border)]">
      {tabs.map(({ label, href }) => {
        const active = href === "/people" ? pathname === "/people" : pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            className={[
              "px-4 py-2 text-sm font-medium transition-colors border-b-2 -mb-px",
              active
                ? "border-[var(--brand-primary)] text-[var(--brand-primary)]"
                : "border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]",
            ].join(" ")}
          >
            {label}
          </Link>
        );
      })}
    </div>
  );
}

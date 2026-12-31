"use client";

import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { Search } from "lucide-react";
import { useRef, useTransition } from "react";
import { Badge } from "@/components/ui/badge";

interface Department { id: string; name: string }
interface Role { id: string; name: string }

interface PeopleFiltersProps {
  departments: Department[];
  roles: Role[];
  currentQ?: string;
}

export function PeopleFilters({ departments, roles, currentQ }: PeopleFiltersProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [, startTransition] = useTransition();
  const searchRef = useRef<HTMLInputElement>(null);

  // Read active state from live searchParams so badges update instantly on click
  const activeDept = searchParams.get("departmentId") ?? undefined;
  const activeRole = searchParams.get("roleId") ?? undefined;

  function navigate(overrides: Record<string, string | undefined>) {
    const params = new URLSearchParams(searchParams.toString());
    for (const [key, val] of Object.entries(overrides)) {
      if (val == null || val === "") {
        params.delete(key);
      } else {
        params.set(key, val);
      }
    }
    startTransition(() => {
      router.push(`${pathname}?${params.toString()}`);
    });
  }

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    navigate({ q: searchRef.current?.value ?? "" });
  }

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <form onSubmit={handleSearch} className="relative">
        <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[var(--text-muted)]" />
        <input
          ref={searchRef}
          name="q"
          defaultValue={currentQ}
          placeholder="Search members…"
          className="pl-8 pr-3 h-8 rounded-md border border-[var(--border)] text-sm bg-white text-[var(--text-primary)] w-52"
        />
      </form>

      {departments.length > 0 && (
        <div className="flex items-center gap-1.5">
          <span className="text-xs text-[var(--text-muted)] font-medium shrink-0">Dept</span>
          <div className="flex gap-1 flex-wrap">
            {departments.map((d) => (
              <button key={d.id} onClick={() => navigate({ departmentId: activeDept === d.id ? undefined : d.id })}>
                <Badge
                  variant={activeDept === d.id ? "purple" : "muted"}
                  className="cursor-pointer hover:opacity-80 transition-opacity"
                >
                  {d.name}
                </Badge>
              </button>
            ))}
          </div>
        </div>
      )}

      {roles.length > 0 && (
        <div className="flex items-center gap-1.5">
          <span className="text-xs text-[var(--text-muted)] font-medium shrink-0">Role</span>
          <div className="flex gap-1 flex-wrap">
            {roles.map((r) => (
              <button key={r.id} onClick={() => navigate({ roleId: activeRole === r.id ? undefined : r.id })}>
                <Badge
                  variant={activeRole === r.id ? "info" : "muted"}
                  className="cursor-pointer hover:opacity-80 transition-opacity"
                >
                  {r.name}
                </Badge>
              </button>
            ))}
          </div>
        </div>
      )}

      {(activeDept || activeRole) && (
        <button
          onClick={() => navigate({ departmentId: undefined, roleId: undefined })}
          className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
        >
          Clear filters
        </button>
      )}
    </div>
  );
}

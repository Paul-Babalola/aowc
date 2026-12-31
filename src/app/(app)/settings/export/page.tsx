import { redirect } from "next/navigation";
import { getSessionWithMember } from "@/lib/auth/session";
import { OrgExportPanel } from "@/components/settings/org-export-panel";

export default async function OrgExportPage() {
  const ctx = await getSessionWithMember();
  if (!ctx) redirect("/login");

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h2 className="text-xl font-semibold text-[var(--text-primary)]">Data Export</h2>
        <p className="text-sm text-[var(--text-muted)] mt-1">
          Export your organisation&apos;s data as JSON, CSV, or PDF.
        </p>
      </div>
      <OrgExportPanel />
    </div>
  );
}

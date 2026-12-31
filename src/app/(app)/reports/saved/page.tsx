import Link from "next/link";
import { redirect } from "next/navigation";
import { Plus } from "lucide-react";
import { getSession } from "@/lib/auth/session";
import { prisma } from "@/lib/db/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export default async function SavedReportsPage() {
  const user = await getSession();
  if (!user) redirect("/login");

  const member = await prisma.organizationMember.findFirst({
    where: { userId: user.id, status: "ACTIVE" },
    select: { organizationId: true },
  });
  if (!member) return <div className="p-8" style={{ color: "var(--text-muted)" }}>No organization found.</div>;

  const configs = await prisma.reportConfig.findMany({
    where: { organizationId: member.organizationId },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold" style={{ color: "var(--text-primary)" }}>Saved Reports</h1>
          <p className="text-sm" style={{ color: "var(--text-muted)" }}>{configs.length} saved report{configs.length !== 1 ? "s" : ""}</p>
        </div>
        <Button asChild size="sm">
          <Link href="/reports/saved/new">
            <Plus className="h-4 w-4 mr-1" />
            New Report Config
          </Link>
        </Button>
      </div>

      {configs.length === 0 ? (
        <Card>
          <CardContent className="p-10 text-center">
            <p className="text-sm" style={{ color: "var(--text-muted)" }}>No saved reports yet. Create your first one.</p>
            <Button asChild size="sm" className="mt-4">
              <Link href="/reports/saved/new">New Report Config</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="rounded-xl overflow-hidden" style={{ border: "1px solid var(--border)" }}>
          <table className="w-full text-sm">
            <thead>
              <tr style={{ backgroundColor: "var(--surface-bg)", borderBottom: "1px solid var(--border)" }}>
                {["Name", "Type", "Schedule", "Created", ""].map((h) => (
                  <th key={h} className="text-left px-4 py-2 font-medium text-xs uppercase tracking-wide" style={{ color: "var(--text-muted)" }}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody style={{ backgroundColor: "var(--surface-card)" }}>
              {configs.map((c) => {
                const cfg = c.configJson as Record<string, string>;
                return (
                <tr key={c.id} style={{ borderBottom: "1px solid var(--border)" }}>
                  <td className="px-4 py-3 font-medium" style={{ color: "var(--text-primary)" }}>
                    <div className="flex items-center gap-2">
                      {c.name}
                      {c.isShared && <Badge variant="info" className="text-xs">Shared</Badge>}
                    </div>
                  </td>
                  <td className="px-4 py-3" style={{ color: "var(--text-muted)" }}>
                    {(cfg?.type ?? "—").replace(/_/g, " ")}
                  </td>
                  <td className="px-4 py-3" style={{ color: "var(--text-muted)" }}>
                    {cfg?.schedule ?? "NONE"}
                  </td>
                  <td className="px-4 py-3" style={{ color: "var(--text-muted)" }}>
                    {new Date(c.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                  </td>
                  <td className="px-4 py-3">
                    <Button asChild size="sm" variant="outline">
                      <Link href={`/reports/saved/${c.id}`}>Run</Link>
                    </Button>
                  </td>
                </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

import { notFound, redirect } from "next/navigation";
import { getSessionWithMember } from "@/lib/auth/session";
import { prisma } from "@/lib/db/client";
import { Badge } from "@/components/ui/badge";

const statusVariant: Record<string, "default" | "muted" | "outline"> = {
  DRAFT: "muted",
  SUBMITTED: "default",
  APPROVED: "default",
  REJECTED: "outline",
};

export default async function TimesheetDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await getSessionWithMember();
  if (!session) redirect("/login");

  const { id } = await params;

  const timesheet = await prisma.timesheet.findFirst({
    where: { id, userId: session.user.id },
    include: {
      entries: {
        orderBy: { date: "asc" },
      },
    },
  });

  if (!timesheet) notFound();

  const totalHours = timesheet.entries.reduce((sum: number, e: { hours: { toNumber(): number } }) => sum + e.hours.toNumber(), 0);
  const weekLabel = new Date(timesheet.weekStart).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  type Entry = typeof timesheet.entries[number];
  const entriesByDate = timesheet.entries.reduce<Record<string, Entry[]>>((acc, e) => {
    const key = new Date(e.date).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
    (acc[key] ??= []).push(e);
    return acc;
  }, {});

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">
            Week of {weekLabel}
          </h1>
        </div>
        <div className="flex items-center gap-3">
          <Badge variant={statusVariant[timesheet.status] ?? "muted"}>{timesheet.status}</Badge>
          <span className="text-lg font-bold text-[var(--text-primary)]">{totalHours.toFixed(1)}h total</span>
        </div>
      </div>

      {Object.entries(entriesByDate).length === 0 ? (
        <div className="bg-[var(--surface-card)] border border-[var(--border)] rounded-lg p-8 text-center">
          <p className="text-sm text-[var(--text-muted)]">No entries recorded for this week.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {Object.entries(entriesByDate).map(([date, entries]) => {
            const dayTotal = entries.reduce((s: number, e: Entry) => s + e.hours.toNumber(), 0);
            return (
              <div key={date} className="bg-[var(--surface-card)] border border-[var(--border)] rounded-lg overflow-hidden">
                <div className="flex items-center justify-between px-4 py-2 border-b border-[var(--border)] bg-[var(--surface-bg)]">
                  <span className="text-sm font-semibold text-[var(--text-primary)]">{date}</span>
                  <span className="text-xs text-[var(--text-muted)]">{dayTotal.toFixed(1)}h</span>
                </div>
                <table className="w-full text-sm">
                  <tbody>
                    {entries.map((e: Entry) => (
                      <tr key={e.id} className="border-b border-[var(--border)] last:border-0">
                        <td className="py-2 px-4 text-[var(--text-muted)]">{e.description ?? ""}</td>
                        <td className="py-2 px-4 text-right font-mono">{e.hours.toNumber().toFixed(1)}h</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

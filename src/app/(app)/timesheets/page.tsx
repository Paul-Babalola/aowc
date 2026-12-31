import { redirect } from "next/navigation";
import { getSessionWithMember } from "@/lib/auth/session";
import { prisma } from "@/lib/db/client";
import { TimesheetRow } from "@/components/timesheets/timesheet-row";

export default async function TimesheetsPage() {
  const session = await getSessionWithMember();
  if (!session) redirect("/login");

  const userId = session.user.id;
  const isAdmin = session.member.role.name === "Admin" || session.member.role.name === "Manager";

  const timesheets = await prisma.timesheet.findMany({
    where: isAdmin ? {} : { userId },
    include: {
      entries: { select: { hours: true } },
    },
    orderBy: { weekStart: "desc" },
    take: 50,
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-[var(--text-primary)]">Timesheets</h1>
      </div>

      {timesheets.length === 0 ? (
        <div className="bg-[var(--surface-card)] border border-[var(--border)] rounded-lg p-8 text-center">
          <p className="text-sm text-[var(--text-muted)]">No timesheets yet.</p>
        </div>
      ) : (
        <div className="bg-[var(--surface-card)] border border-[var(--border)] rounded-lg overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[var(--border)]">
                {["Period", "Status", "Total Hours"].map((h) => (
                  <th key={h} className="text-left text-xs font-semibold text-[var(--text-muted)] py-2 px-3">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {timesheets.map((ts) => (
                <TimesheetRow
                  key={ts.id}
                  id={ts.id}
                  memberName={null}
                  weekStart={ts.weekStart.toISOString()}
                  status={ts.status}
                  totalHours={ts.entries.reduce((sum: number, e: { hours: { toNumber(): number } }) => sum + e.hours.toNumber(), 0)}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

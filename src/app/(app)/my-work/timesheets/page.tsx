import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { prisma } from "@/lib/db/client";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TimesheetWeek } from "@/components/timesheets/timesheet-week";

function getMondayOfWeek(date: Date): Date {
  const d = new Date(date);
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  d.setDate(diff);
  d.setHours(0, 0, 0, 0);
  return d;
}

function statusVariant(s: string): "muted" | "info" | "success" | "danger" {
  if (s === "SUBMITTED") return "info";
  if (s === "APPROVED") return "success";
  if (s === "REJECTED") return "danger";
  return "muted";
}

function statusLabel(s: string) {
  return s.charAt(0) + s.slice(1).toLowerCase();
}

export default async function TimesheetsPage() {
  const user = await getSession();
  if (!user) redirect("/login");

  const thisWeekStart = getMondayOfWeek(new Date());

  // Upsert current week timesheet
  const currentSheet = await prisma.timesheet.upsert({
    where: { userId_weekStart: { userId: user.id, weekStart: thisWeekStart } },
    create: { userId: user.id, weekStart: thisWeekStart },
    update: {},
    include: { _count: { select: { entries: true } } },
  });

  const pastSheets = await prisma.timesheet.findMany({
    where: { userId: user.id, id: { not: currentSheet.id } },
    include: { _count: { select: { entries: true } } },
    orderBy: { weekStart: "desc" },
    take: 11,
  });

  return (
    <div className="space-y-6">
      <div className="page-header">
        <h1 className="page-title">Timesheets</h1>
        <p className="page-subtitle">Track and submit your weekly hours</p>
      </div>

      <TimesheetWeek
        timesheetId={currentSheet.id}
        weekStart={currentSheet.weekStart}
        initialStatus={currentSheet.status as "DRAFT" | "SUBMITTED" | "APPROVED" | "REJECTED"}
      />

      {pastSheets.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Past Timesheets</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Week of</th>
                  <th>Entries</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {pastSheets.map((ts) => (
                  <tr key={ts.id}>
                    <td className="font-medium text-[var(--text-primary)]">
                      {new Date(ts.weekStart).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })}
                    </td>
                    <td className="text-[var(--text-muted)]">{ts._count.entries} entries</td>
                    <td>
                      <Badge variant={statusVariant(ts.status)}>
                        {statusLabel(ts.status)}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

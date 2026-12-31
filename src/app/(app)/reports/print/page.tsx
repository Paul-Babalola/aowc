import React from "react";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { prisma } from "@/lib/db/client";

interface PageProps {
  searchParams: Promise<{ type?: string }>;
}

export default async function PrintReportPage({ searchParams }: PageProps) {
  const user = await getSession();
  if (!user) redirect("/login");

  const sp = await searchParams;
  const type = sp.type ?? "projects";

  const member = await prisma.organizationMember.findFirst({
    where: { userId: user.id, status: "ACTIVE" },
    select: { organizationId: true },
  });
  if (!member) return <div>No organization found.</div>;

  const orgId = member.organizationId;
  const org = await prisma.organization.findUnique({ where: { id: orgId }, select: { name: true } });

  let title = "";
  let headers: string[] = [];
  let rows: string[][] = [];

  if (type === "projects") {
    title = "Projects Report";
    headers = ["Name", "Status", "Health", "Progress", "Start Date", "Target Date"];
    const projects = await prisma.project.findMany({
      where: { organizationId: orgId },
      orderBy: { createdAt: "desc" },
    });
    rows = projects.map((p) => [
      p.name,
      p.status,
      p.health,
      `${p.progress}%`,
      p.startDate ? new Date(p.startDate).toLocaleDateString() : "",
      p.targetDate ? new Date(p.targetDate).toLocaleDateString() : "",
    ]);
  } else if (type === "tasks") {
    title = "Tasks Report";
    headers = ["Title", "Project", "Status", "Priority", "Owner", "Due Date"];
    const tasks = await prisma.task.findMany({
      where: { project: { organizationId: orgId } },
      include: {
        project: { select: { name: true } },
        ownerMember: { include: { user: { select: { name: true } } } },
      },
      orderBy: { createdAt: "desc" },
      take: 500,
    });
    rows = tasks.map((t) => [
      t.title,
      t.project.name,
      t.status,
      t.priority,
      t.ownerMember?.user?.name ?? "",
      t.dueDate ? new Date(t.dueDate).toLocaleDateString() : "",
    ]);
  } else if (type === "members") {
    title = "Members Report";
    headers = ["Name", "Email", "Role", "Department", "Status", "Joined"];
    const members = await prisma.organizationMember.findMany({
      where: { organizationId: orgId },
      include: {
        user: { select: { name: true, email: true } },
        role: { select: { name: true } },
        department: { select: { name: true } },
      },
    });
    rows = members.map((m) => [
      m.user.name ?? "",
      m.user.email,
      m.role.name,
      m.department?.name ?? "",
      m.status,
      new Date(m.joinedAt).toLocaleDateString(),
    ]);
  } else if (type === "proposals") {
    title = "Proposals Report";
    headers = ["Title", "Type", "Status", "Submitted", "Category"];
    const proposals = await prisma.proposal.findMany({
      where: { organizationId: orgId },
      include: { submittedBy: { select: { name: true } } },
      orderBy: { createdAt: "desc" },
    });
    rows = proposals.map((p) => [
      p.title,
      p.type,
      p.status,
      p.submittedBy.name ?? "",
      p.category ?? "",
    ]);
  }

  const generated = new Date().toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <title>
          {org?.name} — {title}
        </title>
        <style>{`
          * { box-sizing: border-box; margin: 0; padding: 0; }
          body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; font-size: 12px; padding: 32px; color: #111; }
          h1 { font-size: 20px; font-weight: 700; margin-bottom: 4px; }
          .meta { font-size: 11px; color: #666; margin-bottom: 24px; }
          table { width: 100%; border-collapse: collapse; margin-top: 8px; }
          th { background: #f4f4f5; font-size: 11px; font-weight: 600; text-align: left; padding: 6px 10px; border-bottom: 2px solid #e4e4e7; }
          td { font-size: 12px; padding: 7px 10px; border-bottom: 1px solid #e4e4e7; vertical-align: top; }
          tr:last-child td { border-bottom: none; }
          @media print {
            body { padding: 16px; font-size: 10px; }
            h1 { font-size: 16px; }
            th { font-size: 9px; padding: 4px 8px; }
            td { font-size: 10px; padding: 5px 8px; }
          }
        `}</style>
      </head>
      <body>
        <script
          dangerouslySetInnerHTML={{
            __html: "window.onload = function() { window.print(); }",
          }}
        />
        <h1>
          {org?.name} — {title}
        </h1>
        <p className="meta">Generated {generated}</p>
        {rows.length === 0 ? (
          <p style={{ color: "#666", marginTop: 16 }}>No data to display.</p>
        ) : (
          <table>
            <thead>
              <tr>
                {headers.map((h) => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, i) => (
                <tr key={i}>
                  {row.map((cell, j) => (
                    <td key={j}>{cell}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </body>
    </html>
  );
}

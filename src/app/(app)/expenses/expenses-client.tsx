"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Receipt } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ExpenseForm } from "@/components/expenses/expense-form";
import Link from "next/link";

interface Expense {
  id: string;
  title: string;
  amount: number;
  currency: string;
  category: string;
  status: string;
  submittedById: string;
  createdAt: string;
  project: { id: string; name: string } | null;
}

function statusVariant(s: string): "muted" | "info" | "success" | "danger" | "warning" {
  if (s === "DRAFT") return "muted";
  if (s === "SUBMITTED") return "info";
  if (s === "APPROVED") return "success";
  if (s === "REJECTED") return "danger";
  if (s === "PAID") return "success";
  return "muted";
}

export function ExpensesClient({
  initialExpenses,
  isManager,
  userId,
}: {
  initialExpenses: Expense[];
  isManager: boolean;
  userId: string;
}) {
  const router = useRouter();
  const [expenses, setExpenses] = useState(initialExpenses);
  const [showForm, setShowForm] = useState(false);
  const [tab, setTab] = useState<"mine" | "all">("mine");
  const [acting, setActing] = useState<string | null>(null);

  const displayed = tab === "mine" ? expenses.filter((e) => e.submittedById === userId) : expenses;

  async function act(id: string, action: "submit" | "approve" | "reject") {
    setActing(id);
    try {
      const res = await fetch(`/api/expenses/${id}/approve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      if (res.ok) {
        const updated = await res.json();
        setExpenses((prev) => prev.map((e) => (e.id === id ? { ...e, status: updated.status } : e)));
      }
    } finally {
      setActing(null);
    }
  }

  return (
    <div className="space-y-5">
      <div className="page-header">
        <div>
          <h1 className="page-title">Expenses</h1>
          <p className="page-subtitle">Track and manage expense requests</p>
        </div>
        <Button size="sm" onClick={() => setShowForm(true)}>
          <Plus className="h-4 w-4 mr-1.5" /> Submit Expense
        </Button>
      </div>

      {showForm && (
        <ExpenseForm onCancel={() => { setShowForm(false); router.refresh(); }} />
      )}

      {isManager && (
        <div className="flex gap-2 border-b border-[var(--border)] pb-0">
          {(["mine", "all"] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className="pb-2 px-1 text-sm transition-colors border-b-2"
              style={{
                borderColor: tab === t ? "var(--brand-primary)" : "transparent",
                color: tab === t ? "var(--brand-primary)" : "var(--text-muted)",
                fontWeight: tab === t ? 600 : 400,
                background: "transparent",
              }}
            >
              {t === "mine" ? "My Expenses" : "All Expenses"}
            </button>
          ))}
        </div>
      )}

      {displayed.length === 0 ? (
        <div className="rounded-xl border border-[var(--border)] bg-white py-16 text-center">
          <Receipt className="h-8 w-8 mx-auto mb-3 text-[var(--text-muted)]" />
          <p className="text-sm text-[var(--text-muted)]">No expenses yet.</p>
        </div>
      ) : (
        <div className="rounded-xl border border-[var(--border)] overflow-hidden bg-white">
          <table className="data-table">
            <thead>
              <tr>
                <th>Title</th>
                <th>Category</th>
                <th style={{ textAlign: "right" }}>Amount</th>
                <th>Project</th>
                <th>Status</th>
                <th>Submitted</th>
                <th style={{ width: 120 }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {displayed.map((e) => (
                <tr key={e.id}>
                  <td className="font-medium text-[var(--text-primary)]">{e.title}</td>
                  <td className="text-[var(--text-muted)]">{e.category}</td>
                  <td className="text-right font-mono text-sm">
                    {e.currency} {e.amount.toLocaleString()}
                  </td>
                  <td>
                    {e.project ? (
                      <Link href={`/projects/${e.project.id}`} className="text-sm text-[var(--brand-primary)] hover:underline">
                        {e.project.name}
                      </Link>
                    ) : (
                      <span className="text-[var(--text-muted)]">—</span>
                    )}
                  </td>
                  <td><Badge variant={statusVariant(e.status)}>{e.status}</Badge></td>
                  <td className="text-[var(--text-muted)] text-xs">
                    {new Date(e.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                  </td>
                  <td>
                    <div className="flex gap-1">
                      {e.status === "DRAFT" && e.submittedById === userId && (
                        <Button size="sm" variant="outline" onClick={() => act(e.id, "submit")} disabled={acting === e.id}>
                          Submit
                        </Button>
                      )}
                      {e.status === "SUBMITTED" && isManager && (
                        <>
                          <Button size="sm" onClick={() => act(e.id, "approve")} disabled={acting === e.id}>Approve</Button>
                          <Button size="sm" variant="ghost" onClick={() => act(e.id, "reject")} disabled={acting === e.id}
                            style={{ color: "var(--status-danger)" }}>Reject</Button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

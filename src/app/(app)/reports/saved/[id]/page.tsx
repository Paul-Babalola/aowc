"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, Play, Download, Trash2 } from "lucide-react";

interface ConfigJson {
  type: string;
  fields: string[];
  filters: { field: string; operator: string; value: string }[];
  groupBy?: string | null;
  sortBy?: string | null;
  sortDir?: string;
  schedule?: string;
}

interface Config {
  id: string;
  name: string;
  description: string | null;
  isShared: boolean;
  configJson: ConfigJson;
  createdAt: string;
}

interface RunResult {
  rows: Record<string, unknown>[];
  grouped: Record<string, Record<string, unknown>[]> | null;
  groupedBy: string | null;
  totalCount: number;
  executedAt: string;
}

export default function SavedReportPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { id } = params;

  const [config, setConfig] = useState<Config | null>(null);
  const [result, setResult] = useState<RunResult | null>(null);
  const [running, setRunning] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch(`/api/reports/saved/${id}`)
      .then((r) => r.json())
      .then(setConfig)
      .catch(() => setError("Failed to load report"));
  }, [id]);

  async function runReport() {
    setRunning(true);
    setError("");
    try {
      const res = await fetch(`/api/reports/saved/${id}/run`, { method: "POST" });
      if (!res.ok) throw new Error("Run failed");
      setResult(await res.json());
    } catch {
      setError("Failed to run report");
    } finally {
      setRunning(false);
    }
  }

  async function deleteReport() {
    if (!confirm("Delete this report?")) return;
    setDeleting(true);
    await fetch(`/api/reports/saved/${id}`, { method: "DELETE" });
    router.push("/reports/saved");
  }

  function downloadCSV() {
    if (!result?.rows.length) return;
    const headers = Object.keys(result.rows[0]);
    const escape = (v: unknown) => { const s = String(v ?? ""); return s.includes(",") || s.includes('"') ? `"${s.replace(/"/g, '""')}"` : s; };
    const csv = [headers.join(","), ...result.rows.map((r) => headers.map((h) => escape(r[h])).join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = `${config?.name ?? "report"}.csv`; a.click();
    URL.revokeObjectURL(url);
  }

  if (!config) return <div className="p-8 text-sm" style={{ color: "var(--text-muted)" }}>Loading…</div>;

  const cfg = config.configJson;

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <Button asChild variant="ghost" size="sm">
          <Link href="/reports/saved"><ArrowLeft className="h-4 w-4" /></Link>
        </Button>
        <div className="flex-1">
          <h1 className="text-lg font-semibold" style={{ color: "var(--text-primary)" }}>{config.name}</h1>
          <p className="text-xs" style={{ color: "var(--text-muted)" }}>{cfg.type?.replace(/_/g, " ")} · {cfg.schedule ?? "No schedule"}</p>
        </div>
        <div className="flex gap-2">
          {result && (
            <Button variant="outline" size="sm" onClick={downloadCSV}>
              <Download className="h-4 w-4 mr-1" /> CSV
            </Button>
          )}
          <Button size="sm" onClick={runReport} disabled={running}>
            <Play className="h-4 w-4 mr-1" /> {running ? "Running…" : "Run Report"}
          </Button>
          <Button variant="outline" size="sm" onClick={deleteReport} disabled={deleting}>
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Config summary */}
      <Card>
        <CardContent className="p-4 flex flex-wrap gap-4 text-sm">
          <div><span style={{ color: "var(--text-muted)" }}>Fields: </span><span style={{ color: "var(--text-primary)" }}>{cfg.fields?.join(", ") || "All"}</span></div>
          {cfg.groupBy && <div><span style={{ color: "var(--text-muted)" }}>Group by: </span><span style={{ color: "var(--text-primary)" }}>{cfg.groupBy}</span></div>}
          {cfg.sortBy && <div><span style={{ color: "var(--text-muted)" }}>Sort: </span><span style={{ color: "var(--text-primary)" }}>{cfg.sortBy} {cfg.sortDir}</span></div>}
          {cfg.filters?.length > 0 && <div><span style={{ color: "var(--text-muted)" }}>Filters: </span><span style={{ color: "var(--text-primary)" }}>{cfg.filters.length}</span></div>}
          {config.isShared && <Badge variant="info">Shared</Badge>}
        </CardContent>
      </Card>

      {error && <p className="text-sm text-red-500">{error}</p>}

      {/* Results */}
      {result && (
        <div className="space-y-4">
          <p className="text-xs" style={{ color: "var(--text-muted)" }}>
            {result.totalCount} rows · ran {new Date(result.executedAt).toLocaleTimeString()}
          </p>

          {result.grouped ? (
            Object.entries(result.grouped).map(([group, rows]) => (
              <div key={group}>
                <h3 className="text-sm font-semibold mb-2 capitalize" style={{ color: "var(--text-primary)" }}>
                  {result.groupedBy}: {group} ({rows.length})
                </h3>
                <ResultTable rows={rows} />
              </div>
            ))
          ) : (
            <ResultTable rows={result.rows} />
          )}
        </div>
      )}
    </div>
  );
}

function ResultTable({ rows }: { rows: Record<string, unknown>[] }) {
  if (!rows.length) return <p className="text-sm" style={{ color: "var(--text-muted)" }}>No data.</p>;
  const headers = Object.keys(rows[0]);

  return (
    <div className="rounded-xl overflow-hidden" style={{ border: "1px solid var(--border)" }}>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr style={{ backgroundColor: "var(--surface-bg)", borderBottom: "1px solid var(--border)" }}>
              {headers.map((h) => (
                <th key={h} className="text-left px-4 py-2 font-medium text-xs uppercase tracking-wide whitespace-nowrap" style={{ color: "var(--text-muted)" }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody style={{ backgroundColor: "var(--surface-card)" }}>
            {rows.map((row, i) => (
              <tr key={i} style={{ borderBottom: "1px solid var(--border)" }}>
                {headers.map((h) => (
                  <td key={h} className="px-4 py-2 whitespace-nowrap" style={{ color: "var(--text-primary)" }}>
                    {String(row[h] ?? "—")}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

import React from "react";
import { ChevronsUpDown } from "lucide-react";
import { StatusDot } from "@/components/ui/status-dot";
import { cn } from "@/lib/utils";

export interface DataTableColumn<T = Record<string, unknown>> {
  key: string;
  label: string;
  sortable?: boolean;
  render?: (row: T) => React.ReactNode;
}

type RowStatus = "success" | "pending" | "failed" | "default";

export interface DataTableRow {
  id: string;
  status?: RowStatus;
  [key: string]: unknown;
}

interface DataTableProps<T extends DataTableRow> {
  columns: DataTableColumn<T>[];
  rows: T[];
  onRowClick?: (row: T) => void;
  sortKey?: string;
  sortDir?: "asc" | "desc";
  onSort?: (key: string) => void;
  emptyMessage?: string;
  showStatus?: boolean;
  className?: string;
}

export function DataTable<T extends DataTableRow>({
  columns,
  rows,
  onRowClick,
  sortKey,
  sortDir: _,
  onSort,
  emptyMessage = "No data to display.",
  showStatus = true,
  className,
}: DataTableProps<T>) {
  return (
    <div
      className={cn("overflow-hidden", className)}
      style={{
        borderRadius: "var(--radius-xl)",
        border: "1px solid var(--border)",
        background: "var(--surface-card)",
      }}
    >
      <div className="overflow-x-auto">
        <table className="w-full border-collapse">
          <thead>
            <tr style={{ background: "var(--surface-hover)" }}>
              {showStatus && <th className="w-10" />}
              {columns.map((col) => (
                <th
                  key={col.key}
                  className="text-left"
                  style={{
                    padding: "10px 16px",
                    fontSize: 12,
                    fontWeight: 500,
                    color: "var(--text-muted)",
                    borderBottom: "1px solid var(--border)",
                  }}
                >
                  {col.sortable ? (
                    <button
                      className="flex items-center gap-1 group"
                      onClick={() => onSort?.(col.key)}
                      style={{ color: "inherit", background: "none", border: "none", cursor: "pointer", padding: 0 }}
                    >
                      {col.label}
                      <ChevronsUpDown
                        style={{
                          width: 11,
                          height: 11,
                          color: sortKey === col.key ? "var(--brand-primary)" : "var(--border-strong)",
                        }}
                      />
                    </button>
                  ) : (
                    col.label
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td
                  colSpan={columns.length + (showStatus ? 1 : 0)}
                  className="text-center"
                  style={{ padding: "48px 16px", color: "var(--text-muted)", fontSize: 13 }}
                >
                  {emptyMessage}
                </td>
              </tr>
            ) : (
              rows.map((row) => (
                <tr
                  key={row.id}
                  onClick={() => onRowClick?.(row)}
                  className="hover:bg-[var(--surface-hover)] transition-colors"
                  style={{
                    borderBottom: "1px solid var(--border)",
                    cursor: onRowClick ? "pointer" : undefined,
                  }}
                >
                  {showStatus && (
                    <td style={{ paddingLeft: 16, paddingTop: 14, paddingBottom: 14, verticalAlign: "middle" }}>
                      <StatusDot status={row.status ?? "default"} />
                    </td>
                  )}
                  {columns.map((col) => (
                    <td
                      key={col.key}
                      style={{
                        padding: "14px 16px",
                        verticalAlign: "middle",
                        fontSize: 13.5,
                        color: "var(--text-primary)",
                      }}
                    >
                      {col.render ? col.render(row) : (row[col.key] as React.ReactNode)}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

"use client";

import React from "react";
import { X, CalendarDays, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

interface FilterField {
  key: string;
  label: string;
  type: "daterange" | "select";
  options?: { value: string; label: string }[];
}

interface FilterValues {
  [key: string]: string | string[];
}

interface FilterPanelProps {
  title?: string;
  fields: FilterField[];
  values: FilterValues;
  onChange: (key: string, value: string | string[]) => void;
  onApply: () => void;
  onReset: () => void;
  onClose: () => void;
  activeCount?: number;
  className?: string;
}

export function FilterPanel({
  title = "Filter Table",
  fields,
  values,
  onChange,
  onApply,
  onReset,
  onClose,
  activeCount = 0,
  className,
}: FilterPanelProps) {
  return (
    <div
      className={cn("flex flex-col", className)}
      style={{
        background: "var(--surface-card)",
        borderRadius: "var(--radius-xl)",
        boxShadow: "var(--shadow-dropdown)",
        border: "1px solid var(--border)",
        width: 320,
        overflow: "hidden",
      }}
    >
      {/* Header */}
      <div
        className="flex items-center justify-between px-5 py-4"
        style={{ borderBottom: "1px solid var(--border)" }}
      >
        <p style={{ fontSize: 14, fontWeight: 600, color: "var(--text-primary)" }}>{title}</p>
        <button
          onClick={onClose}
          className="rounded-md p-1 transition-colors"
          style={{ color: "var(--text-muted)", background: "none", border: "none", cursor: "pointer" }}
          onMouseEnter={(e) => {
            (e.currentTarget as HTMLElement).style.background = "var(--surface-hover)";
          }}
          onMouseLeave={(e) => {
            (e.currentTarget as HTMLElement).style.background = "none";
          }}
        >
          <X style={{ width: 15, height: 15 }} />
        </button>
      </div>

      {/* Fields */}
      <div className="flex flex-col px-5 py-4 gap-4">
        {fields.map((field) => {
          if (field.type === "daterange") {
            const val = (values[field.key] as string) || "";
            const [startDate = "", endDate = ""] = val.split("|");
            return (
              <div key={field.key}>
                <p style={{ fontSize: 11.5, color: "var(--text-muted)", marginBottom: 8 }}>
                  {field.label}
                </p>
                <div className="flex items-center gap-2">
                  <div className="flex flex-col gap-1 flex-1">
                    <span style={{ fontSize: 11, fontWeight: 600, color: "var(--brand-primary)" }}>
                      Start date:
                    </span>
                    <div
                      className="flex items-center justify-between rounded-lg px-3"
                      style={{
                        height: 36,
                        border: "1px solid var(--border)",
                        background: "var(--surface-card)",
                      }}
                    >
                      <input
                        type="date"
                        value={startDate}
                        onChange={(e) =>
                          onChange(field.key, `${e.target.value}|${endDate}`)
                        }
                        className="bg-transparent text-xs outline-none flex-1 min-w-0"
                        style={{ color: "var(--text-primary)" }}
                      />
                      <CalendarDays style={{ width: 14, height: 14, color: "var(--text-muted)", flexShrink: 0 }} />
                    </div>
                  </div>
                  <div className="flex flex-col gap-1 flex-1">
                    <span style={{ fontSize: 11, fontWeight: 600, color: "var(--brand-primary)" }}>
                      End date:
                    </span>
                    <div
                      className="flex items-center justify-between rounded-lg px-3"
                      style={{
                        height: 36,
                        border: "1px solid var(--border)",
                        background: "var(--surface-card)",
                      }}
                    >
                      <input
                        type="date"
                        value={endDate}
                        onChange={(e) =>
                          onChange(field.key, `${startDate}|${e.target.value}`)
                        }
                        className="bg-transparent text-xs outline-none flex-1 min-w-0"
                        style={{ color: "var(--text-primary)" }}
                      />
                      <CalendarDays style={{ width: 14, height: 14, color: "var(--text-muted)", flexShrink: 0 }} />
                    </div>
                  </div>
                </div>
              </div>
            );
          }

          if (field.type === "select") {
            return (
              <div key={field.key}>
                <p style={{ fontSize: 11.5, color: "var(--text-muted)", marginBottom: 6 }}>
                  {field.label}
                </p>
                <div
                  className="flex items-center justify-between rounded-lg px-3 cursor-pointer"
                  style={{
                    height: 36,
                    border: "1px solid var(--border)",
                    background: "var(--surface-card)",
                  }}
                >
                  <span style={{ fontSize: 13, color: "var(--text-muted)" }}>
                    {(values[field.key] as string) || `Select ${field.label.toLowerCase()}`}
                  </span>
                  <ChevronDown style={{ width: 14, height: 14, color: "var(--text-muted)" }} />
                </div>
              </div>
            );
          }

          return null;
        })}
      </div>

      {/* Footer */}
      <div
        className="flex items-center gap-3 px-5 py-4"
        style={{ borderTop: "1px solid var(--border)" }}
      >
        <button
          onClick={onReset}
          className="btn btn-secondary flex-1"
          style={{ borderRadius: "var(--radius-md)", justifyContent: "center" }}
        >
          Reset
        </button>
        <button
          onClick={onApply}
          className="btn btn-primary flex-1"
          style={{
            borderRadius: "var(--radius-md)",
            justifyContent: "center",
            background: "var(--brand-primary)",
          }}
        >
          Apply{activeCount > 0 ? ` (${activeCount})` : ""}
        </button>
      </div>
    </div>
  );
}

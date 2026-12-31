import React from "react";
import { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface KpiTileProps {
  label: string;
  value: string | number;
  icon: LucideIcon;
  updatedAt?: string;
  iconColor?: string;
  className?: string;
}

export function KpiTile({
  label,
  value,
  icon: Icon,
  updatedAt,
  iconColor,
  className,
}: KpiTileProps) {
  const resolvedColor = iconColor ?? "var(--brand-primary)";

  return (
    <div
      className={cn("stat-tile relative overflow-hidden", className)}
      style={{ display: "flex", flexDirection: "column" }}
    >
      {/* Top row: label + icon circle */}
      <div className="flex items-start justify-between">
        <p className="stat-tile-label">{label}</p>
        <div
          className="flex shrink-0 items-center justify-center rounded-full"
          style={{
            width: 36,
            height: 36,
            background: "var(--brand-primary-light)",
          }}
        >
          <Icon
            style={{ width: 18, height: 18, color: resolvedColor }}
            strokeWidth={1.75}
          />
        </div>
      </div>

      {/* Large value */}
      <p className="stat-tile-value">{value}</p>

      {/* Footer — only shown when a real timestamp is provided */}
      {updatedAt && (
        <p className="stat-tile-sub mt-auto pt-3">{updatedAt}</p>
      )}

      {/* Decorative watermark icon */}
      <div
        aria-hidden
        className="pointer-events-none absolute bottom-1 right-2"
        style={{ opacity: 0.055 }}
      >
        <Icon style={{ width: 80, height: 80, color: resolvedColor }} strokeWidth={1} />
      </div>
    </div>
  );
}

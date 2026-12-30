import React from "react";
import { LucideIcon, TrendingUp, TrendingDown, Minus } from "lucide-react";
import { cn } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/card";

interface KpiTileProps {
  label: string;
  value: string | number;
  icon: LucideIcon;
  trend?: { value: number; label: string };
  iconColor?: string;
  className?: string;
}

export function KpiTile({ label, value, icon: Icon, trend, iconColor, className }: KpiTileProps) {
  const trendPositive = trend && trend.value > 0;
  const trendNeutral = trend && trend.value === 0;

  return (
    <Card className={cn("", className)}>
      <CardContent className="pt-5">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs font-medium text-[var(--text-muted)] uppercase tracking-wide">
              {label}
            </p>
            <p className="mt-1 text-2xl font-semibold text-[var(--text-primary)]">{value}</p>
            {trend && (
              <div
                className={cn(
                  "mt-1 flex items-center gap-1 text-xs font-medium",
                  trendNeutral
                    ? "text-[var(--text-muted)]"
                    : trendPositive
                      ? "text-[var(--status-success)]"
                      : "text-[var(--status-danger)]",
                )}
              >
                {trendNeutral ? (
                  <Minus className="h-3 w-3" />
                ) : trendPositive ? (
                  <TrendingUp className="h-3 w-3" />
                ) : (
                  <TrendingDown className="h-3 w-3" />
                )}
                <span>{trend.label}</span>
              </div>
            )}
          </div>
          <div
            className="flex h-10 w-10 items-center justify-center rounded-xl"
            style={{ backgroundColor: iconColor ? `${iconColor}18` : "var(--surface-bg)" }}
          >
            <Icon
              className="h-5 w-5"
              style={{ color: iconColor ?? "var(--brand-primary)" }}
              strokeWidth={2}
            />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

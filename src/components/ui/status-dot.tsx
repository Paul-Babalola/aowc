import React from "react";
import { CheckCircle2, Clock, XCircle, Circle } from "lucide-react";

type Status = "success" | "pending" | "failed" | "default";

interface StatusDotProps {
  status: Status;
  className?: string;
}

const config: Record<Status, { icon: React.ElementType; color: string }> = {
  success: { icon: CheckCircle2, color: "#16a34a" },
  pending: { icon: Clock,        color: "#d97706" },
  failed:  { icon: XCircle,      color: "#dc2626" },
  default: { icon: Circle,       color: "#7B6F8A" },
};

export function StatusDot({ status, className }: StatusDotProps) {
  const { icon: Icon, color } = config[status] ?? config.default;
  return (
    <Icon
      style={{ width: 16, height: 16, color, flexShrink: 0 }}
      strokeWidth={2}
      className={className}
    />
  );
}

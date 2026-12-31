import * as React from "react";
import { cn } from "@/lib/utils";

type BadgeVariant =
  | "default"
  | "outline"
  | "success"
  | "warning"
  | "danger"
  | "info"
  | "purple"
  | "teal"
  | "muted";

const variantClass: Record<BadgeVariant, string> = {
  default:  "badge-grey",
  // outline: visually distinct from default — same neutral palette but with an explicit border
  outline:  "badge-grey border border-[var(--border-strong)]",
  success:  "badge-green",
  warning:  "badge-yellow",
  danger:   "badge-red",
  info:     "badge-blue",
  purple:   "badge-purple",
  teal:     "badge-teal",
  // muted: semantic alias for default grey
  muted:    "badge-grey",
};

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
}

export function Badge({ className, variant = "default", ...props }: BadgeProps) {
  return (
    <span
      className={cn("badge", variantClass[variant], className)}
      {...props}
    />
  );
}

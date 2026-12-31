"use client";

import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cn } from "@/lib/utils";

type ButtonVariant = "default" | "outline" | "ghost" | "destructive" | "link";
type ButtonSize = "sm" | "default" | "lg" | "icon";

const variantClass: Record<ButtonVariant, string> = {
  default:     "btn-primary",
  outline:     "btn-secondary",
  ghost:       "btn-ghost",
  destructive: "btn-primary",
  link:        "btn-ghost",
};

const sizeClass: Record<ButtonSize, string> = {
  sm:      "btn-sm",
  default: "",
  lg:      "btn-lg",
  icon:    "btn-sm",
};

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  asChild?: boolean;
  variant?: ButtonVariant;
  size?: ButtonSize;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "default", size = "default", asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        className={cn("btn", variantClass[variant], sizeClass[size], className)}
        ref={ref}
        {...props}
      />
    );
  },
);
Button.displayName = "Button";

export { Button as default };

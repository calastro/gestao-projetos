import * as React from "react";

import { cn } from "@/lib/utils";

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "ghost" | "outline" | "primary" | "secondary" | "danger";
};

const variantClasses: Record<NonNullable<ButtonProps["variant"]>, string> = {
  danger:
    "bg-rose-500 text-white shadow-lg shadow-rose-500/20 hover:bg-rose-400 disabled:bg-rose-300",
  ghost:
    "bg-transparent text-slate-200 hover:bg-white/10 disabled:text-slate-500",
  outline:
    "border border-white/15 bg-white/5 text-slate-100 hover:border-cyan-400/40 hover:bg-cyan-400/10 disabled:border-white/10 disabled:text-slate-500",
  primary:
    "bg-cyan-400 text-slate-950 shadow-lg shadow-cyan-500/20 hover:bg-cyan-300 disabled:bg-cyan-200",
  secondary:
    "bg-slate-800 text-slate-100 hover:bg-slate-700 disabled:bg-slate-800/60 disabled:text-slate-500",
};

export function Button({
  className,
  type = "button",
  variant = "primary",
  ...props
}: ButtonProps) {
  return (
    <button
      className={cn(
        "inline-flex h-11 items-center justify-center rounded-2xl px-4 text-sm font-semibold transition disabled:cursor-not-allowed",
        variantClasses[variant],
        className,
      )}
      type={type}
      {...props}
    />
  );
}

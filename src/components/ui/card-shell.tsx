import * as React from "react";

import { cn } from "@/lib/utils";

export function CardShell({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "min-w-0 rounded-[28px] border border-white/10 bg-slate-900/80 p-5 shadow-[0_24px_80px_-40px_rgba(14,165,233,0.45)] backdrop-blur",
        className,
      )}
    >
      {children}
    </div>
  );
}

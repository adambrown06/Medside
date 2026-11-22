import * as React from "react";
import { cn } from "@/lib/utils";

interface SplitPaneProps {
  left: React.ReactNode;
  right: React.ReactNode;
  className?: string;
}

/**
 * 60/40 Glass-Box Split-Screen layout for side-by-side evidence verification.
 * Stacks cleanly on narrow viewports.
 */
export function SplitPane({ left, right, className }: SplitPaneProps) {
  return (
    <div
      className={cn(
        "grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] items-start",
        className,
      )}
    >
      <section className="min-w-0">{left}</section>
      <aside className="min-w-0 lg:sticky lg:top-6">{right}</aside>
    </div>
  );
}

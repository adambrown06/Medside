import * as React from "react";
import { cn } from "@/lib/utils";

interface SplitPaneProps {
  left: React.ReactNode;
  right: React.ReactNode;
  className?: string;
}

/**
 * Asymmetric 7/5 Glass-Box layout with a single hairline vertical divider on desktop.
 */
export function SplitPane({ left, right, className }: SplitPaneProps) {
  return (
    <div
      className={cn(
        "grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-0 items-start border-t border-b border-rule",
        className,
      )}
    >
      <section className="min-w-0 lg:col-span-7 lg:pr-8 lg:border-r lg:border-rule py-6">
        {left}
      </section>
      <aside className="min-w-0 lg:col-span-5 lg:pl-8 lg:sticky lg:top-6 py-6">
        {right}
      </aside>
    </div>
  );
}

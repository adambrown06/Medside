import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

/**
 * Quiet, editorial typographic stamps — minimal fill, crisp hairline structure.
 */
const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-[2px] border px-2 py-0.5 text-[10px] font-medium font-stamp uppercase tracking-[0.08em]",
  {
    variants: {
      variant: {
        verified: "border-accent/35 bg-accent-tint/70 text-accent",
        triage: "border-highlight/40 bg-highlight-tint text-highlight",
        override: "border-ink bg-ink text-paper-elevated",
        draft: "border-rule-strong bg-transparent text-ink-muted",
        accent: "border-accent/30 bg-transparent text-accent",
      },
    },
    defaultVariants: {
      variant: "draft",
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}

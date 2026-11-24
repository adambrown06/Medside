import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

/**
 * Status indicator: small 7px dot + plain sentence-case word.
 * Zero bordered pills or loud SaaS chips.
 */
const badgeVariants = cva(
  "inline-flex items-center gap-2 text-[14px] font-normal leading-snug tabular-nums",
  {
    variants: {
      variant: {
        verified: "text-ink",
        triage: "text-highlight font-medium",
        override: "text-ink font-medium",
        draft: "text-ink-muted",
        accent: "text-accent",
      },
    },
    defaultVariants: {
      variant: "draft",
    },
  },
);

const DOT_COLOR: Record<string, string> = {
  verified: "bg-accent",
  triage: "bg-highlight",
  override: "bg-ink",
  draft: "bg-rule-strong",
  accent: "bg-accent",
};

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant = "draft", children, ...props }: BadgeProps) {
  const dotColor = DOT_COLOR[variant ?? "draft"] ?? DOT_COLOR.draft;
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props}>
      <span className={cn("inline-block h-[7px] w-[7px] rounded-full shrink-0", dotColor)} aria-hidden="true" />
      {children}
    </span>
  );
}

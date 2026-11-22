import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-medium font-stamp",
  {
    variants: {
      variant: {
        verified: "bg-trust-emerald-bg text-trust-emerald",
        triage: "bg-triage-amber-bg text-triage-amber",
        override: "bg-human-indigo-bg text-human-indigo",
        draft: "bg-neutral-stone-bg text-neutral-stone",
        safety: "bg-care-rose-bg text-care-rose",
        teal: "bg-brand-teal-soft text-brand-teal",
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

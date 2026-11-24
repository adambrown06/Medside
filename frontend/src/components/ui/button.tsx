import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

/**
 * Calm clinical controls: 6px radius, 120ms hover, 80ms 1px settle press,
 * deep calm teal primary accent, zero shadows or glows.
 */
const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 rounded-[6px] font-medium transition-[background-color,border-color,color,opacity,transform] duration-[120ms] ease-[cubic-bezier(0.2,0,0,1)] active:duration-[80ms] active:translate-y-[1px] active:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-paper disabled:pointer-events-none disabled:opacity-40 cursor-pointer",
  {
    variants: {
      variant: {
        primary:
          "bg-accent text-paper-elevated border border-accent hover:bg-accent-hover hover:border-accent-hover",
        secondary:
          "bg-transparent text-ink border border-rule-strong hover:bg-ink/[0.04] hover:border-ink/40",
        ghost:
          "bg-transparent text-ink-muted hover:text-ink underline-offset-4 hover:underline px-1",
        safety:
          "bg-transparent text-highlight border border-highlight/40 hover:bg-highlight-tint",
      },
      size: {
        sm: "h-9 px-3.5 text-sm",
        md: "h-10 px-5 text-sm",
        lg: "h-11 px-6 text-base",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "md",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => (
    <button
      ref={ref}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  ),
);
Button.displayName = "Button";

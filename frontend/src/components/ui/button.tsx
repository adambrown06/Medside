import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

/**
 * Architectural clinical buttons:
 * - Primary uses Deep Clinical Navy (#0F2942) for calm authority (keeping Calm Teal scarce).
 * - Crisp 2px corners, tactile ink-fill transitions, zero generic SaaS glow or scale-lift.
 */
const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 rounded-[2px] font-medium tracking-[-0.01em] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-paper disabled:pointer-events-none disabled:opacity-40 cursor-pointer",
  {
    variants: {
      variant: {
        primary:
          "bg-ink text-paper-elevated border border-ink hover:bg-accent hover:border-accent",
        secondary:
          "bg-transparent text-ink border border-ink/25 hover:border-ink hover:bg-ink hover:text-paper-elevated",
        ghost:
          "bg-transparent text-ink-muted hover:text-ink underline-offset-4 hover:underline px-1",
        safety:
          "bg-transparent text-highlight border border-highlight/45 hover:bg-highlight hover:text-paper-elevated",
      },
      size: {
        sm: "h-8 px-3.5 text-xs font-stamp uppercase tracking-[0.06em]",
        md: "h-10 px-5 text-sm",
        lg: "h-12 px-6 text-sm",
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

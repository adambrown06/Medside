import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";

interface MedsideLogoProps {
  to?: string;
  subtitle?: string;
  className?: string;
}

/**
 * Medside wordmark logo (transparent/blended on warm paper) + optional subtitle.
 */
export function MedsideLogo({ to = "/", subtitle, className }: MedsideLogoProps) {
  const inner = (
    <span className={cn("inline-flex items-center gap-3 select-none", className)}>
      <img
        src="/medside-logo.png"
        alt="Medside"
        className="h-9 sm:h-10 w-auto object-contain mix-blend-multiply"
      />
      {subtitle && (
        <span className="hidden sm:inline text-xs text-ink-muted">
          {subtitle}
        </span>
      )}
    </span>
  );

  return to ? <Link to={to}>{inner}</Link> : inner;
}

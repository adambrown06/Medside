import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";

interface MedsideLogoProps {
  to?: string;
  subtitle?: string;
  className?: string;
}

/**
 * Medside geometric mark + wordmark.
 * Rule: Always written as "Medside" (never "Medside.ai" or "MedSide").
 */
export function MedsideLogo({ to = "/", subtitle, className }: MedsideLogoProps) {
  const inner = (
    <span className={cn("inline-flex items-center gap-2.5 select-none", className)}>
      <svg
        width="24"
        height="24"
        viewBox="0 0 32 32"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect width="32" height="32" rx="6" fill="#0F2942" />
        <path
          d="M7 22V11.5C7 10.6716 7.67157 10 8.5 10H9.2C9.8 10 10.35 10.35 10.6 10.9L14.5 19.5L18.4 10.9C18.65 10.35 19.2 10 19.8 10H20.5C21.3284 10 22 10.6716 22 11.5V22"
          stroke="#F8FAFC"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M22 16.5H24.5C25.3284 16.5 26 17.1716 26 18V20.5"
          stroke="#0D9488"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <circle cx="26" cy="21.5" r="2" fill="#0D9488" />
      </svg>

      <span className="flex items-baseline gap-2.5">
        <span className="font-display text-[19px] font-semibold tracking-[-0.025em] text-ink">
          Medside
        </span>
        {subtitle && (
          <span className="hidden sm:inline font-stamp text-[11px] uppercase tracking-[0.08em] text-ink-muted">
            {subtitle}
          </span>
        )}
      </span>
    </span>
  );

  return to ? <Link to={to}>{inner}</Link> : inner;
}

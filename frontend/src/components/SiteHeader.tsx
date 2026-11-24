import { Link } from "react-router-dom";

interface SiteHeaderProps {
  right?: React.ReactNode;
  homeTo?: string;
}

/**
 * Quiet, stationary top bar. Stays still while page content enters beneath it.
 */
export function SiteHeader({ right, homeTo = "/" }: SiteHeaderProps) {
  return (
    <header
      style={{
        borderBottom: "1px solid var(--rule)",
        backgroundColor: "var(--bg)",
      }}
    >
      <div
        className="shell"
        style={{
          height: "64px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "16px",
        }}
      >
        <Link
          to={homeTo}
          style={{
            fontFamily: "var(--font-serif)",
            fontSize: "1.1875rem",
            color: "var(--ink)",
            textDecoration: "none",
            letterSpacing: "-0.01em",
          }}
        >
          Clinical Reasoning Simulator
        </Link>
        {right && (
          <nav style={{ display: "flex", alignItems: "center", gap: "24px" }}>
            {right}
          </nav>
        )}
      </div>
    </header>
  );
}

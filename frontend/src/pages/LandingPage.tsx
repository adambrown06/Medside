import { Link } from "react-router-dom";
import { SiteHeader } from "@/components/SiteHeader";

/**
 * Screen 1 — Landing.
 * Large serif headline, one supporting line, two text-weight entries: Student and Faculty.
 * No demo, no feature grid, no cards. Footer is one line.
 */
export function LandingPage() {
  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column" }}>
      <SiteHeader />

      <main
        className="shell page-enter"
        style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          paddingTop: "var(--space-12)",
          paddingBottom: "var(--space-12)",
        }}
      >
        <div style={{ maxWidth: "660px" }}>
          <h1 className="t-xl" style={{ marginBottom: "var(--space-3)" }}>
            Practice spoken patient interviews with faculty-reviewed feedback.
          </h1>
          <p className="t-base" style={{ color: "var(--ink-muted)", marginBottom: "var(--space-6)" }}>
            Conduct a simulated clinical encounter, write a short note, and receive formative
            feedback after your faculty reviewer signs off.
          </p>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "var(--space-6)",
              borderTop: "1px solid var(--rule)",
              paddingTop: "var(--space-4)",
            }}
          >
            <Link
              to="/student"
              className="text-link"
              style={{ fontSize: "var(--text-lg)", fontFamily: "var(--font-serif)", fontWeight: 400 }}
            >
              Student
            </Link>
            <Link
              to="/faculty"
              className="text-link"
              style={{ fontSize: "var(--text-lg)", fontFamily: "var(--font-serif)", fontWeight: 400 }}
            >
              Faculty
            </Link>
          </div>
        </div>
      </main>

      <footer
        className="shell"
        style={{
          borderTop: "1px solid var(--rule)",
          paddingTop: "var(--space-3)",
          paddingBottom: "var(--space-4)",
        }}
      >
        <p className="t-xs">Clinical Reasoning Simulator — formative practice only.</p>
      </footer>
    </div>
  );
}

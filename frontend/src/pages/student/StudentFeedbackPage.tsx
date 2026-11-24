import { Link, useParams } from "react-router-dom";
import { SiteHeader } from "@/components/SiteHeader";
import { ItemStatusLabel } from "@/components/StatusIndicator";
import { getEncounter, type EvidenceItem } from "@/data/simulatorStore";

/**
 * Screen 6 — Waiting and feedback.
 * Before release: one calm line saying faculty will release feedback.
 * After release: feedback grouped by skill, status dot, quoted moment, "Practice only",
 * and faculty comment + reviewer name. Never shows a grade, band, rank, or pass/fail.
 */
export function StudentFeedbackPage() {
  const { encounterId } = useParams<{ encounterId: string }>();
  const encounter = encounterId ? getEncounter(encounterId) : undefined;

  if (!encounter) {
    return (
      <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column" }}>
        <SiteHeader />
        <main className="shell page-enter" style={{ paddingTop: "var(--space-12)" }}>
          <h1 className="t-lg" style={{ marginBottom: "var(--space-2)" }}>
            Encounter not found
          </h1>
          <p className="t-sm" style={{ color: "var(--ink-muted)", marginBottom: "var(--space-4)" }}>
            We could not find a record for that encounter.
          </p>
          <Link to="/student/stations" className="text-link">
            Return to scenarios
          </Link>
        </main>
      </div>
    );
  }

  // Strictly gate feedback until faculty release
  if (encounter.status !== "released") {
    return (
      <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column" }}>
        <SiteHeader
          right={
            <Link to="/student/stations" className="text-link text-link-muted">
              Back to scenarios
            </Link>
          }
        />
        <main
          className="shell page-enter"
          style={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            paddingBottom: "var(--space-12)",
          }}
        >
          <div style={{ maxWidth: "560px" }}>
            <p className="t-xs" style={{ marginBottom: "var(--space-1)" }}>
              {encounter.scenarioTitle} · {encounter.patientLabel}
            </p>
            <h1 className="t-xl" style={{ marginBottom: "var(--space-3)" }}>
              Submitted for review
            </h1>
            <p className="t-base" style={{ color: "var(--ink-muted)", marginBottom: "var(--space-6)" }}>
              Your encounter is with faculty. Feedback will appear here once your reviewer releases
              it.
            </p>
            <Link to="/student/stations" className="text-link">
              Return to scenarios
            </Link>
          </div>
        </main>
      </div>
    );
  }

  // Group released feedback items by skill domain
  const grouped = encounter.items.reduce<Record<string, EvidenceItem[]>>((acc, item) => {
    (acc[item.domain] ??= []).push(item);
    return acc;
  }, {});

  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column" }}>
      <SiteHeader
        right={
          <Link to="/student/stations" className="text-link text-link-muted">
            Back to scenarios
          </Link>
        }
      />

      <main
        className="shell page-enter"
        style={{
          flex: 1,
          paddingTop: "var(--space-8)",
          paddingBottom: "var(--space-12)",
          maxWidth: "780px",
        }}
      >
        <div style={{ marginBottom: "var(--space-6)" }}>
          <p className="t-xs" style={{ marginBottom: "var(--space-1)" }}>
            Reviewed by {encounter.reviewedBy} · {encounter.reviewedAt}
          </p>
          <h1 className="t-xl" style={{ marginBottom: "var(--space-2)" }}>
            {encounter.scenarioTitle}
          </h1>
          <p className="t-sm" style={{ color: "var(--ink-muted)" }}>
            Formative feedback only. Nothing in this encounter is graded.
          </p>
        </div>

        {encounter.facultyComment && (
          <section
            style={{
              borderTop: "1px solid var(--rule)",
              paddingTop: "var(--space-4)",
              marginBottom: "var(--space-6)",
            }}
          >
            <h2 className="t-xs" style={{ marginBottom: "var(--space-1)" }}>
              Faculty comment
            </h2>
            <p className="t-base">{encounter.facultyComment}</p>
          </section>
        )}

        <div style={{ display: "grid", gap: "var(--space-6)" }}>
          {Object.entries(grouped).map(([domain, items]) => (
            <section key={domain} style={{ borderTop: "1px solid var(--rule)", paddingTop: "var(--space-4)" }}>
              <h2 className="t-lg" style={{ marginBottom: "var(--space-3)" }}>
                {domain}
              </h2>

              <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: "var(--space-4)" }}>
                {items.map((item) => (
                  <li key={item.id}>
                    <div
                      style={{
                        display: "flex",
                        flexWrap: "wrap",
                        alignItems: "baseline",
                        justifyContent: "space-between",
                        gap: "8px 16px",
                      }}
                    >
                      <span className="t-base">{item.label}</span>
                      <div style={{ display: "inline-flex", alignItems: "center", gap: "16px" }}>
                        {!item.counts && <span className="t-xs">Practice only</span>}
                        <ItemStatusLabel status={item.status} />
                      </div>
                    </div>

                    {item.quote && item.status !== "not_found" && (
                      <blockquote
                        className="t-sm"
                        style={{
                          margin: "8px 0 0",
                          paddingLeft: "16px",
                          borderLeft: "2px solid var(--accent)",
                          color: "var(--ink-muted)",
                        }}
                      >
                        “{item.quote}”
                      </blockquote>
                    )}

                    {item.facultyReason && (
                      <p className="t-xs" style={{ marginTop: "6px" }}>
                        {item.facultyReason}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </main>
    </div>
  );
}

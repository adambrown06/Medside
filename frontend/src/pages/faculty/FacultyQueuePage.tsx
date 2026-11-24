import { useState } from "react";
import { Link } from "react-router-dom";
import { SiteHeader } from "@/components/SiteHeader";
import { EncounterStatusLabel } from "@/components/StatusIndicator";
import { loadEncounters } from "@/data/simulatorStore";

/**
 * Screen 8 — Faculty queue.
 * Hairline table-like list: anonymous student code, scenario, time, status dot.
 * Whole row is the link. Default filter is "Needs review"; one text control switches to "All".
 */
export function FacultyQueuePage() {
  const facultyName = sessionStorage.getItem("crs_faculty_name") || "Dr. Elena Vance";
  const [filter, setFilter] = useState<"needs_review" | "all">("needs_review");

  const all = loadEncounters();
  const visible =
    filter === "needs_review" ? all.filter((e) => e.status === "needs_review") : all;

  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column" }}>
      <SiteHeader
        right={
          <>
            <span className="t-xs">{facultyName}</span>
            <Link to="/faculty" className="text-link text-link-muted">
              Sign out
            </Link>
          </>
        }
      />

      <main
        className="shell page-enter"
        style={{
          flex: 1,
          paddingTop: "var(--space-8)",
          paddingBottom: "var(--space-12)",
        }}
      >
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "baseline",
            justifyContent: "space-between",
            gap: "16px",
            marginBottom: "var(--space-6)",
          }}
        >
          <h1 className="t-xl">Review queue</h1>
          <div style={{ display: "flex", alignItems: "center", gap: "20px" }}>
            <button
              type="button"
              className={`text-link ${filter === "needs_review" ? "" : "text-link-muted"}`}
              aria-pressed={filter === "needs_review"}
              onClick={() => setFilter("needs_review")}
            >
              Needs review
            </button>
            <button
              type="button"
              className={`text-link ${filter === "all" ? "" : "text-link-muted"}`}
              aria-pressed={filter === "all"}
              onClick={() => setFilter("all")}
            >
              All
            </button>
          </div>
        </div>

        {visible.length === 0 ? (
          <p
            className="t-sm"
            style={{
              color: "var(--ink-muted)",
              borderTop: "1px solid var(--rule)",
              paddingTop: "var(--space-4)",
            }}
          >
            No encounters are waiting for review.
          </p>
        ) : (
          <div style={{ borderTop: "1px solid var(--rule)" }}>
            {visible.map((enc) => (
              <Link
                key={enc.id}
                to={`/faculty/review/${enc.id}`}
                className="list-row"
                style={{
                  display: "grid",
                  gridTemplateColumns: "96px minmax(0, 1.4fr) minmax(0, 1fr) auto",
                  gap: "12px 20px",
                  alignItems: "center",
                }}
              >
                <span className="t-sm tabular" style={{ fontWeight: 500 }}>
                  {enc.studentCode}
                </span>
                <span style={{ fontFamily: "var(--font-serif)", fontSize: "1.1875rem" }}>
                  {enc.scenarioTitle}
                </span>
                <span className="t-xs tabular">{enc.submittedLabel}</span>
                <EncounterStatusLabel status={enc.status} />
              </Link>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}

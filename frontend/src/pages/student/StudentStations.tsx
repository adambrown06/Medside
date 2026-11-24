import { Link } from "react-router-dom";
import { SiteHeader } from "@/components/SiteHeader";
import { EncounterStatusLabel } from "@/components/StatusIndicator";
import { loadEncounters, SCENARIOS } from "@/data/simulatorStore";

/**
 * Screen 2b — Station list.
 * Plain hairline rows: title, patient age & sex, setting, expected minutes.
 * Whole row is clickable. No badges, vitals, specialty tags, or configurator.
 */
export function StudentStations() {
  const studentCode = sessionStorage.getItem("crs_student_code") || "S-4182";
  const myEncounters = loadEncounters().filter(
    (e) => e.studentCode.toLowerCase() === studentCode.toLowerCase(),
  );

  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column" }}>
      <SiteHeader
        right={
          <>
            <span className="t-xs tabular">{studentCode}</span>
            <Link to="/student" className="text-link text-link-muted">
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
        <section style={{ marginBottom: "var(--space-8)" }}>
          <h1 className="t-xl" style={{ marginBottom: "var(--space-1)" }}>
            Practice scenarios
          </h1>
          <p className="t-sm" style={{ color: "var(--ink-muted)", marginBottom: "var(--space-6)" }}>
            Select a scenario to read the door sheet before entering the room.
          </p>

          <div style={{ borderTop: "1px solid var(--rule)" }}>
            {SCENARIOS.map((s) => (
              <Link
                key={s.id}
                to={`/student/station/${s.id}`}
                className="list-row"
                style={{
                  display: "grid",
                  gridTemplateColumns: "minmax(0, 1.5fr) minmax(0, 1fr) auto",
                  gap: "12px 24px",
                  alignItems: "baseline",
                }}
              >
                <div>
                  <span
                    style={{
                      fontFamily: "var(--font-serif)",
                      fontSize: "1.25rem",
                      color: "var(--ink)",
                      display: "block",
                    }}
                  >
                    {s.title}
                  </span>
                  <span className="t-xs">
                    {s.patientAge}-year-old {s.patientSex}
                  </span>
                </div>
                <span className="t-sm" style={{ color: "var(--ink-muted)" }}>
                  {s.setting}
                </span>
                <span className="t-xs tabular" style={{ whiteSpace: "nowrap" }}>
                  {s.minutes} min
                </span>
              </Link>
            ))}
          </div>
        </section>

        {myEncounters.length > 0 && (
          <section>
            <h2 className="t-lg" style={{ marginBottom: "var(--space-3)" }}>
              Your encounters
            </h2>
            <div style={{ borderTop: "1px solid var(--rule)" }}>
              {myEncounters.map((enc) => (
                <Link
                  key={enc.id}
                  to={`/student/feedback/${enc.id}`}
                  className="list-row"
                  style={{
                    display: "grid",
                    gridTemplateColumns: "minmax(0, 1.5fr) minmax(0, 1fr) auto",
                    gap: "12px 24px",
                    alignItems: "center",
                  }}
                >
                  <span style={{ fontFamily: "var(--font-serif)", fontSize: "1.125rem" }}>
                    {enc.scenarioTitle}
                  </span>
                  <span className="t-xs tabular">{enc.submittedLabel}</span>
                  <EncounterStatusLabel status={enc.status} />
                </Link>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}

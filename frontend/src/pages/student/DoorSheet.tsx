import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { SiteHeader } from "@/components/SiteHeader";
import { getScenario } from "@/data/simulatorStore";

/**
 * Screen 3 — Door sheet and consent (one calm page).
 * Two optional consent switches (default off). Starting counts as practice consent.
 * Primary button: "Start interview". Quiet text link: "Use text instead".
 */
export function DoorSheet() {
  const { caseId } = useParams<{ caseId: string }>();
  const navigate = useNavigate();
  const scenario = getScenario(caseId || "chest-pain-58m");

  const [consentResearch, setConsentResearch] = useState(false);
  const [consentLicensing, setConsentLicensing] = useState(false);

  const launch = (mode: "voice" | "text") => {
    navigate(`/student/interview/${scenario.id}`, {
      state: { mode, consentResearch, consentLicensing },
    });
  };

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
            Door sheet · {scenario.setting}
          </p>
          <h1 className="t-xl" style={{ marginBottom: "var(--space-2)" }}>
            {scenario.title}
          </h1>
          <p className="t-base" style={{ color: "var(--ink-muted)" }}>
            {scenario.patientName}, {scenario.patientAge}-year-old {scenario.patientSex} ·{" "}
            <span className="tabular">{scenario.minutes} minutes</span>
          </p>
        </div>

        {/* Reason for visit */}
        <section
          style={{
            borderTop: "1px solid var(--rule)",
            paddingTop: "var(--space-4)",
            marginBottom: "var(--space-6)",
          }}
        >
          <h2 className="t-xs" style={{ marginBottom: "var(--space-1)" }}>
            Reason for visit
          </h2>
          <p className="t-base">{scenario.reasonForVisit}</p>
        </section>

        {/* Vitals */}
        <section
          style={{
            borderTop: "1px solid var(--rule)",
            paddingTop: "var(--space-4)",
            marginBottom: "var(--space-6)",
          }}
        >
          <h2 className="t-xs" style={{ marginBottom: "var(--space-2)" }}>
            Vitals
          </h2>
          <dl
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))",
              gap: "var(--space-3)",
              margin: 0,
            }}
          >
            {scenario.vitals.map((v) => (
              <div key={v.label}>
                <dt className="t-xs">{v.label}</dt>
                <dd className="t-sm tabular" style={{ margin: "2px 0 0", fontWeight: 500 }}>
                  {v.value}
                </dd>
              </div>
            ))}
          </dl>
        </section>

        {/* Skills practiced */}
        <section
          style={{
            borderTop: "1px solid var(--rule)",
            paddingTop: "var(--space-4)",
            marginBottom: "var(--space-6)",
          }}
        >
          <h2 className="t-xs" style={{ marginBottom: "var(--space-2)" }}>
            Skills practiced
          </h2>
          <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: "12px" }}>
            {scenario.skills.map((skill) => (
              <li key={skill.domain} className="t-sm">
                <span style={{ fontWeight: 500 }}>{skill.domain}:</span>{" "}
                <span style={{ color: "var(--ink-muted)" }}>{skill.text}</span>
              </li>
            ))}
          </ul>
        </section>

        {/* Optional consent choices (default off; starting counts as practice consent) */}
        <section
          style={{
            borderTop: "1px solid var(--rule)",
            paddingTop: "var(--space-4)",
            marginBottom: "var(--space-6)",
            display: "grid",
            gap: "var(--space-3)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "16px" }}>
            <span id="consent-research-label" className="t-sm" style={{ color: "var(--ink-muted)" }}>
              Allow de-identified encounter records to be used for educational research (optional).
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={consentResearch}
              aria-labelledby="consent-research-label"
              className="switch-track"
              onClick={() => setConsentResearch((v) => !v)}
            >
              <span className="switch-thumb" />
            </button>
          </div>

          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "16px" }}>
            <span id="consent-licensing-label" className="t-sm" style={{ color: "var(--ink-muted)" }}>
              Allow de-identified records to be included in future educational licensing (optional).
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={consentLicensing}
              aria-labelledby="consent-licensing-label"
              className="switch-track"
              onClick={() => setConsentLicensing((v) => !v)}
            >
              <span className="switch-thumb" />
            </button>
          </div>
        </section>

        {/* Single primary action + quiet text link */}
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            gap: "var(--space-4)",
            paddingTop: "var(--space-2)",
          }}
        >
          <button type="button" className="btn-primary" onClick={() => launch("voice")}>
            Start interview
          </button>
          <button
            type="button"
            className="text-link text-link-muted"
            onClick={() => launch("text")}
          >
            Use text instead
          </button>
        </div>
      </main>
    </div>
  );
}

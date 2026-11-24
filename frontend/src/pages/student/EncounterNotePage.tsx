import { useEffect, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { SiteHeader } from "@/components/SiteHeader";
import {
  createSubmittedEncounter,
  getScenario,
  type DialogueTurn,
} from "@/data/simulatorStore";

/**
 * Screen 5 — Note.
 * One page, four labeled fields (Problem summary, Differential, Tests, Uncertainty).
 * Plain-text autosave indicator. One primary button: "Submit".
 */
export function EncounterNotePage() {
  const { caseId } = useParams<{ caseId: string }>();
  const location = useLocation();
  const navigate = useNavigate();
  const scenario = getScenario(caseId || "chest-pain-58m");

  const navState = (location.state as {
    turns?: DialogueTurn[];
    consentResearch?: boolean;
    consentLicensing?: boolean;
  } | null) ?? {};

  const draftKey = `crs_note_draft_${scenario.id}`;

  const [problemSummary, setProblemSummary] = useState("");
  const [differential, setDifferential] = useState("");
  const [tests, setTests] = useState("");
  const [uncertainty, setUncertainty] = useState("");
  const [saveLabel, setSaveLabel] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Quiet autosave
  useEffect(() => {
    if (!problemSummary && !differential && !tests && !uncertainty) return;
    setSaveLabel("Saving...");
    const id = window.setTimeout(() => {
      sessionStorage.setItem(
        draftKey,
        JSON.stringify({ problemSummary, differential, tests, uncertainty }),
      );
      setSaveLabel("Saved");
    }, 300);
    return () => window.clearTimeout(id);
  }, [problemSummary, differential, tests, uncertainty, draftKey]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!problemSummary.trim() || !differential.trim()) {
      setError("Complete the problem summary and differential before submitting.");
      return;
    }
    setError("");
    setSubmitting(true);

    const studentCode = sessionStorage.getItem("crs_student_code") || "S-4182";
    const encounter = createSubmittedEncounter({
      studentCode,
      scenario,
      consentResearch: Boolean(navState.consentResearch),
      consentLicensing: Boolean(navState.consentLicensing),
      turns: navState.turns ?? [],
      note: {
        problemSummary: problemSummary.trim(),
        differential: differential.trim(),
        tests: tests.trim(),
        uncertainty: uncertainty.trim(),
      },
    });
    sessionStorage.removeItem(draftKey);
    navigate(`/student/feedback/${encounter.id}`);
  };

  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column" }}>
      <SiteHeader
        right={
          saveLabel ? (
            <span className="t-xs soft-fade">{saveLabel}</span>
          ) : undefined
        }
      />

      <main
        className="shell page-enter"
        style={{
          flex: 1,
          paddingTop: "var(--space-8)",
          paddingBottom: "var(--space-12)",
          maxWidth: "720px",
        }}
      >
        <div style={{ marginBottom: "var(--space-6)" }}>
          <p className="t-xs" style={{ marginBottom: "var(--space-1)" }}>
            {scenario.title} · {scenario.patientName}, {scenario.patientAge}
          </p>
          <h1 className="t-xl">Post-encounter note</h1>
        </div>

        <form onSubmit={handleSubmit} style={{ display: "grid", gap: "var(--space-4)" }}>
          <label style={{ display: "block" }}>
            <span className="t-sm" style={{ display: "block", fontWeight: 500, marginBottom: "8px" }}>
              Problem summary
            </span>
            <textarea
              rows={3}
              className="field"
              value={problemSummary}
              onChange={(e) => setProblemSummary(e.target.value)}
              placeholder="Summarize the patient's presentation in one or two sentences."
            />
          </label>

          <label style={{ display: "block" }}>
            <span className="t-sm" style={{ display: "block", fontWeight: 500, marginBottom: "8px" }}>
              Differential
            </span>
            <textarea
              rows={4}
              className="field"
              value={differential}
              onChange={(e) => setDifferential(e.target.value)}
              placeholder="List the most likely and must-not-miss diagnoses in order."
            />
          </label>

          <label style={{ display: "block" }}>
            <span className="t-sm" style={{ display: "block", fontWeight: 500, marginBottom: "8px" }}>
              Tests
            </span>
            <textarea
              rows={3}
              className="field"
              value={tests}
              onChange={(e) => setTests(e.target.value)}
              placeholder="List the immediate diagnostic tests or next steps you would order."
            />
          </label>

          <label style={{ display: "block" }}>
            <span className="t-sm" style={{ display: "block", fontWeight: 500, marginBottom: "8px" }}>
              Uncertainty
            </span>
            <textarea
              rows={3}
              className="field"
              value={uncertainty}
              onChange={(e) => setUncertainty(e.target.value)}
              placeholder="Note anything that remained unclear or that you would ask next time."
            />
          </label>

          {error && (
            <p className="t-xs" role="alert" style={{ color: "var(--amber)" }}>
              {error}
            </p>
          )}

          <div style={{ paddingTop: "var(--space-2)" }}>
            <button type="submit" className="btn-primary" disabled={submitting}>
              {submitting ? "Scoring your encounter..." : "Submit"}
            </button>
          </div>
        </form>
      </main>
    </div>
  );
}

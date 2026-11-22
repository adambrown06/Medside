import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";

export function StudentLogin() {
  const [mode, setMode] = useState<"cohort" | "station">("cohort");
  const [cohortCode, setCohortCode] = useState("");
  const [encounterId, setEncounterId] = useState("");
  const [accessCode, setAccessCode] = useState("");
  const [error, setError] = useState("");
  const navigate = useNavigate();

  const handleCohortSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = cohortCode.trim();
    if (!cleaned) {
      setError("Enter your student or cohort code to open your practice library.");
      return;
    }
    sessionStorage.setItem("crs_student_cohort", cleaned);
    navigate("/student/hub");
  };

  const handleStationSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!encounterId.trim() || !accessCode.trim()) {
      setError("Enter both the encounter ID and station access code.");
      return;
    }
    sessionStorage.setItem("crs_student_code", accessCode.trim());
    navigate(`/student/encounter/chest-pain-58m`, {
      state: { encounterId: encounterId.trim(), accessCode: accessCode.trim() },
    });
  };

  return (
    <div className="min-h-screen bg-paper flex flex-col">
      <header className="border-b border-rule px-5 sm:px-8 py-4 flex items-center justify-between">
        <Link to="/" className="font-serif text-lg font-medium text-ink">
          Clinical Reasoning Simulator
        </Link>
        <Link
          to="/faculty"
          className="link-rule text-xs font-stamp uppercase tracking-wider text-ink-muted hover:text-ink"
        >
          Faculty Sign In
        </Link>
      </header>

      <main className="flex-1 flex items-center justify-center px-5 py-12">
        <div className="w-full max-w-md border border-rule bg-paper-elevated p-8 space-y-6 reveal reveal-1">
          <div className="space-y-1.5">
            <p className="type-label text-accent">Student Portal</p>
            <h1 className="type-heading">Sign in to practice</h1>
            <p className="text-sm leading-relaxed text-ink-muted">
              Formative clinical interviews—never graded. Enter your cohort code to view assigned
              stations and custom practice cases.
            </p>
          </div>

          {/* Mode Toggle */}
          <div className="grid grid-cols-2 border border-rule bg-paper-recessed/50 p-1">
            <button
              type="button"
              onClick={() => {
                setMode("cohort");
                setError("");
              }}
              className={
                mode === "cohort"
                  ? "py-1.5 font-stamp text-[11px] uppercase tracking-wider bg-paper-elevated text-ink border border-rule cursor-pointer"
                  : "py-1.5 font-stamp text-[11px] uppercase tracking-wider text-ink-muted hover:text-ink cursor-pointer"
              }
            >
              Student / Cohort Code
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("station");
                setError("");
              }}
              className={
                mode === "station"
                  ? "py-1.5 font-stamp text-[11px] uppercase tracking-wider bg-paper-elevated text-ink border border-rule cursor-pointer"
                  : "py-1.5 font-stamp text-[11px] uppercase tracking-wider text-ink-muted hover:text-ink cursor-pointer"
              }
            >
              Single Station Code
            </button>
          </div>

          {mode === "cohort" ? (
            <form onSubmit={handleCohortSubmit} className="space-y-5">
              <label className="block space-y-1.5">
                <span className="font-stamp text-xs uppercase tracking-wider text-ink-muted">
                  Student or Cohort Code
                </span>
                <input
                  type="text"
                  value={cohortCode}
                  onChange={(e) => setCohortCode(e.target.value)}
                  placeholder="e.g. MS2-FALL"
                  autoFocus
                  className="w-full border border-rule-strong bg-paper px-3 py-2.5 text-sm font-stamp text-ink focus:border-accent focus:outline-none"
                />
              </label>

              {error && <p className="text-xs font-stamp text-highlight">{error}</p>}

              <div className="flex items-center justify-between pt-2">
                <Link
                  to="/"
                  className="link-rule text-xs font-stamp uppercase tracking-wider text-ink-muted"
                >
                  Back
                </Link>
                <Button type="submit" variant="primary">
                  Open Practice Hub
                </Button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleStationSubmit} className="space-y-4">
              <label className="block space-y-1.5">
                <span className="font-stamp text-xs uppercase tracking-wider text-ink-muted">
                  Encounter ID
                </span>
                <input
                  type="text"
                  value={encounterId}
                  onChange={(e) => setEncounterId(e.target.value)}
                  placeholder="Provided by faculty"
                  className="w-full border border-rule-strong bg-paper px-3 py-2.5 text-sm font-stamp text-ink focus:border-accent focus:outline-none"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="font-stamp text-xs uppercase tracking-wider text-ink-muted">
                  Station Access Code
                </span>
                <input
                  type="password"
                  value={accessCode}
                  onChange={(e) => setAccessCode(e.target.value)}
                  placeholder="One-time station code"
                  className="w-full border border-rule-strong bg-paper px-3 py-2.5 text-sm font-stamp text-ink focus:border-accent focus:outline-none"
                />
              </label>

              {error && <p className="text-xs font-stamp text-highlight">{error}</p>}

              <div className="flex items-center justify-between pt-2">
                <Link
                  to="/"
                  className="link-rule text-xs font-stamp uppercase tracking-wider text-ink-muted"
                >
                  Back
                </Link>
                <Button type="submit" variant="primary">
                  Open Door Sheet
                </Button>
              </div>
            </form>
          )}
        </div>
      </main>
    </div>
  );
}

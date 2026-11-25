import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { MedsideLogo } from "@/components/ui/MedsideLogo";
import { CUSTOMIZER_OPTIONS } from "@/data/studentCases";
import { findCaseByCode, getAllStudentCases } from "@/data/caseStore";
import { getStudentEncounters } from "@/data/encounterStore";

export function StudentHub() {
  const navigate = useNavigate();
  const cases = getAllStudentCases();
  const studentId = sessionStorage.getItem("crs_student_id") || "STU-2041";
  const cohort = sessionStorage.getItem("crs_student_cohort") || "MS2-FALL";
  const mySubmissions = getStudentEncounters(studentId);

  const [encounterCode, setEncounterCode] = useState("");
  const [codeError, setCodeError] = useState("");

  const [specialty, setSpecialty] = useState(CUSTOMIZER_OPTIONS.specialties[0]);
  const [setting, setSetting] = useState(CUSTOMIZER_OPTIONS.settings[0]);
  const [complaintId, setComplaintId] = useState(CUSTOMIZER_OPTIONS.complaints[0].id);
  const [demeanor, setDemeanor] = useState(CUSTOMIZER_OPTIONS.demeanors[0]);
  const [complexity, setComplexity] = useState(CUSTOMIZER_OPTIONS.complexity[0]);
  const [focus, setFocus] = useState(CUSTOMIZER_OPTIONS.rubricFocus[0]);
  const [customChartNote, setCustomChartNote] = useState("");
  const [customPreVisitResult, setCustomPreVisitResult] = useState("");

  const handleRandomize = () => {
    const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(Math.random() * arr.length)];
    const pickedComplaint = pick(CUSTOMIZER_OPTIONS.complaints);
    setComplaintId(pickedComplaint.id);
    setSpecialty(pick(CUSTOMIZER_OPTIONS.specialties));
    setSetting(pick(CUSTOMIZER_OPTIONS.settings));
    setDemeanor(pick(CUSTOMIZER_OPTIONS.demeanors));
    setComplexity(pick(CUSTOMIZER_OPTIONS.complexity));
    setFocus(
      pickedComplaint.type === "difficult_news"
        ? "SPIKES & NURSE Difficult News"
        : pick(CUSTOMIZER_OPTIONS.rubricFocus),
    );
  };

  const handleJoinByCode = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = encounterCode.trim();
    if (!cleaned) {
      setCodeError("Enter the encounter code provided by your faculty.");
      return;
    }
    const matched = findCaseByCode(cleaned);
    if (!matched) {
      setCodeError(`No station found for code "${cleaned}". Check with your faculty.`);
      return;
    }
    setCodeError("");
    navigate(`/student/encounter/${matched.id}`, {
      state: { encounterCode: matched.code },
    });
  };

  const handleLaunchCustom = (e: React.FormEvent) => {
    e.preventDefault();
    navigate(`/student/encounter/${complaintId}`, {
      state: {
        customConfig: {
          specialty,
          setting,
          demeanor,
          complexity,
          focus,
          intakeNote: customChartNote.trim() || undefined,
          preVisitResult: customPreVisitResult.trim() || undefined,
        },
      },
    });
  };

  return (
    <div className="min-h-screen bg-paper text-ink">
      {/* Header */}
      <header className="border-b border-rule bg-paper-elevated sticky top-0 z-20">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-3.5 sm:px-8">
          <MedsideLogo subtitle={`${studentId} · ${cohort}`} />

          <div className="flex items-center gap-4">
            <span className="hidden sm:inline font-stamp text-[11px] text-ink-muted">
              FORMATIVE PRACTICE · UNGRADED
            </span>
            <Link to="/student">
              <Button variant="secondary" size="sm">
                Sign Out
              </Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-5 py-10 sm:px-8 space-y-14">
        {/* Intro */}
        <section className="reveal reveal-1 flex flex-wrap items-end justify-between gap-6 border-b border-rule pb-8">
          <div className="space-y-2 max-w-2xl">
            <p className="type-label text-accent">Student Practice Hub</p>
            <h1 className="type-display">Choose a patient encounter.</h1>
            <p className="text-base text-ink-muted leading-relaxed">
              Enter a faculty encounter code, launch an assigned clinical station, or configure your
              own practice scenario.
            </p>
          </div>
          <div className="font-stamp text-xs text-ink-muted space-y-1 text-left sm:text-right">
            <p className="text-ink">{cases.length} ASSIGNED STATIONS AVAILABLE</p>
            <p>VOICE OR TEXT-ONLY MODE SUPPORTED</p>
          </div>
        </section>

        {/* My Submitted Encounters & Released Feedback */}
        {mySubmissions.length > 0 && (
          <section className="reveal reveal-2 space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <div>
                <p className="type-label text-accent">Your Submissions &amp; Feedback</p>
                <h2 className="type-heading mt-1">Completed encounters</h2>
              </div>
              <span className="font-stamp text-xs text-ink-muted">
                FEEDBACK UNLOCKS ONCE FACULTY SIGN OFF
              </span>
            </div>

            <div className="divide-y divide-rule border-t border-b border-rule bg-paper-elevated">
              {mySubmissions.map((sub) => (
                <div
                  key={sub.id}
                  className="flex flex-wrap items-center justify-between gap-4 p-5"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h3 className="font-serif text-lg text-ink">{sub.caseTitle}</h3>
                      {sub.status === "released" && sub.review ? (
                        <Badge variant="verified">
                          RELEASED BY {sub.review.reviewedBy}
                        </Badge>
                      ) : (
                        <Badge variant="triage">AWAITING FACULTY REVIEW</Badge>
                      )}
                    </div>
                    <p className="font-stamp text-xs text-ink-muted">
                      {sub.id} · {sub.patientLabel} ·{" "}
                      {sub.status === "released" && sub.review
                        ? sub.review.finalBand
                        : `Submitted ${sub.submittedAt}`}
                    </p>
                  </div>

                  {sub.status === "released" ? (
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => navigate(`/student/feedback/${sub.id}`)}
                    >
                      View Released Feedback
                    </Button>
                  ) : (
                    <span className="font-stamp text-[11px] uppercase tracking-wider text-ink-muted">
                      Pending Faculty Sign-Off
                    </span>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Module 1 — Join by Faculty Encounter Code */}
        <section className="reveal reveal-2 space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <div>
              <p className="type-label text-ink-muted">01 / Direct Station Access</p>
              <h2 className="type-heading mt-1">Have a faculty encounter code?</h2>
            </div>
          </div>

          <form
            onSubmit={handleJoinByCode}
            className="border border-rule bg-paper-elevated p-5 flex flex-col sm:flex-row sm:items-end gap-4"
          >
            <label className="flex-1 space-y-1.5">
              <span className="font-stamp text-[11px] uppercase tracking-wider text-ink-muted">
                Faculty-Provided Encounter Code
              </span>
              <input
                type="text"
                value={encounterCode}
                onChange={(e) => setEncounterCode(e.target.value)}
                placeholder="e.g. MED-1001"
                className="w-full border border-rule-strong bg-paper px-3 py-2 text-sm font-stamp text-ink focus:border-accent focus:outline-none"
              />
            </label>
            <Button type="submit" variant="primary">
              Join Station
            </Button>
          </form>
          {codeError && <p className="text-xs font-stamp text-highlight">{codeError}</p>}
        </section>

        {/* Module 2 — Assigned by Faculty */}
        <section className="reveal reveal-3 space-y-5">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <div>
              <p className="type-label text-ink-muted">02 / Assigned by Faculty</p>
              <h2 className="type-heading mt-1">Core clinical stations</h2>
            </div>
            <span className="font-stamp text-xs text-ink-muted">
              RUBRIC EXPECTATIONS SHOWN BEFORE YOU ENTER
            </span>
          </div>

          <div className="divide-y divide-rule border-t border-b border-rule bg-paper-elevated">
            {cases.map((c, idx) => (
              <div
                key={c.id}
                className="grid grid-cols-1 gap-4 p-6 md:grid-cols-12 md:items-center hover:bg-paper-recessed/35 transition-colors"
              >
                <div className="md:col-span-1 font-serif text-2xl text-accent">
                  {String(idx + 1).padStart(2, "0")}
                </div>

                <div className="md:col-span-6 space-y-1">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h3 className="font-serif text-xl text-ink">{c.title}</h3>
                    <Badge variant="accent">{c.specialty}</Badge>
                  </div>
                  <p className="text-sm text-ink-muted">
                    {c.patient.name}, {c.patient.age}
                    {c.patient.sex[0]} · {c.setting}
                  </p>
                  <p className="text-xs text-ink-muted pt-0.5">{c.chiefComplaint}</p>
                </div>

                <div className="md:col-span-3 font-stamp text-[11px] text-ink-muted space-y-1">
                  <p>WINDOW: {c.durationMin} MIN</p>
                  <p>
                    BP {c.vitals.bp} · HR {c.vitals.hr}
                  </p>
                </div>

                <div className="md:col-span-2 flex md:justify-end">
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => navigate(`/student/encounter/${c.id}`)}
                  >
                    Open Door Sheet
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Module 3 — Structured Custom Practice Builder */}
        <section className="reveal reveal-4 space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="type-label text-ink-muted">03 / Self-Directed Practice</p>
              <h2 className="type-heading mt-1">Configure or randomize a station</h2>
            </div>
            <Button type="button" variant="secondary" size="sm" onClick={handleRandomize}>
              Randomize Station
            </Button>
          </div>

          <form
            onSubmit={handleLaunchCustom}
            className="border border-rule bg-paper-elevated p-6 sm:p-8 space-y-6"
          >
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              <label className="space-y-1.5">
                <span className="font-stamp text-[11px] uppercase tracking-wider text-ink-muted">
                  Clinical Presentation
                </span>
                <select
                  value={complaintId}
                  onChange={(e) => setComplaintId(e.target.value)}
                  className="w-full border border-rule-strong bg-paper px-3 py-2.5 text-sm text-ink focus:border-accent focus:outline-none"
                >
                  {CUSTOMIZER_OPTIONS.complaints.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1.5">
                <span className="font-stamp text-[11px] uppercase tracking-wider text-ink-muted">
                  Specialty
                </span>
                <select
                  value={specialty}
                  onChange={(e) => setSpecialty(e.target.value)}
                  className="w-full border border-rule-strong bg-paper px-3 py-2.5 text-sm text-ink focus:border-accent focus:outline-none"
                >
                  {CUSTOMIZER_OPTIONS.specialties.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1.5">
                <span className="font-stamp text-[11px] uppercase tracking-wider text-ink-muted">
                  Clinical Setting
                </span>
                <select
                  value={setting}
                  onChange={(e) => setSetting(e.target.value)}
                  className="w-full border border-rule-strong bg-paper px-3 py-2.5 text-sm text-ink focus:border-accent focus:outline-none"
                >
                  {CUSTOMIZER_OPTIONS.settings.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1.5">
                <span className="font-stamp text-[11px] uppercase tracking-wider text-ink-muted">
                  Patient Demeanor
                </span>
                <select
                  value={demeanor}
                  onChange={(e) => setDemeanor(e.target.value)}
                  className="w-full border border-rule-strong bg-paper px-3 py-2.5 text-sm text-ink focus:border-accent focus:outline-none"
                >
                  {CUSTOMIZER_OPTIONS.demeanors.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1.5">
                <span className="font-stamp text-[11px] uppercase tracking-wider text-ink-muted">
                  Training Level
                </span>
                <select
                  value={complexity}
                  onChange={(e) => setComplexity(e.target.value)}
                  className="w-full border border-rule-strong bg-paper px-3 py-2.5 text-sm text-ink focus:border-accent focus:outline-none"
                >
                  {CUSTOMIZER_OPTIONS.complexity.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1.5">
                <span className="font-stamp text-[11px] uppercase tracking-wider text-ink-muted">
                  Focus Rubric
                </span>
                <select
                  value={focus}
                  onChange={(e) => setFocus(e.target.value)}
                  className="w-full border border-rule-strong bg-paper px-3 py-2.5 text-sm text-ink focus:border-accent focus:outline-none"
                >
                  {CUSTOMIZER_OPTIONS.rubricFocus.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 border-t border-rule pt-4">
              <label className="space-y-1.5">
                <span className="font-stamp text-[11px] uppercase tracking-wider text-ink-muted">
                  Custom Intake / Triage Note (Optional)
                </span>
                <input
                  type="text"
                  value={customChartNote}
                  onChange={(e) => setCustomChartNote(e.target.value)}
                  placeholder="e.g. Referred from urgent care for persistent dyspnea"
                  className="w-full border border-rule-strong bg-paper px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
                />
              </label>

              <label className="space-y-1.5">
                <span className="font-stamp text-[11px] uppercase tracking-wider text-ink-muted">
                  Pre-Visit Lab / Imaging Result (Optional)
                </span>
                <input
                  type="text"
                  value={customPreVisitResult}
                  onChange={(e) => setCustomPreVisitResult(e.target.value)}
                  placeholder="e.g. D-dimer elevated; CXR clear"
                  className="w-full border border-rule-strong bg-paper px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-rule pt-4">
              <p className="text-xs text-ink-muted">
                Custom practice stations use the same verified rubric engine and never reveal the
                underlying diagnostic key.
              </p>
              <Button type="submit" variant="secondary">
                Prepare Custom Door Sheet
              </Button>
            </div>
          </form>
        </section>
      </main>
    </div>
  );
}

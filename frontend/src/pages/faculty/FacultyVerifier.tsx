import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SplitPane } from "@/components/ui/split-pane";
import { AudioPlayer, formatTime } from "@/components/ui/audio-player";
import { FACULTY_ENCOUNTERS, OVERRIDE_REASONS } from "@/data/facultyQueue";

export function FacultyVerifier() {
  const { encounterId } = useParams<{ encounterId: string }>();
  const navigate = useNavigate();
  const encounter =
    FACULTY_ENCOUNTERS.find((e) => e.id === encounterId) ?? FACULTY_ENCOUNTERS[0];

  const [leftTab, setLeftTab] = useState<"transcript" | "note">("transcript");
  const [selectedId, setSelectedId] = useState(encounter.items[0].id);
  const [audioSec, setAudioSec] = useState(encounter.items[0].timeSec ?? 0);
  const [playing, setPlaying] = useState(false);

  const [decisions, setDecisions] = useState<
    Record<string, { action: "approved" | "overridden"; reason?: string }>
  >({});
  const [overridePickerOpen, setOverridePickerOpen] = useState(false);
  const [finalBand, setFinalBand] = useState(encounter.aiDraft.suggestedBand);
  const [feedbackDraft, setFeedbackDraft] = useState(encounter.aiDraft.overallFeedback);
  const [released, setReleased] = useState(false);

  const selectedItem =
    encounter.items.find((i) => i.id === selectedId) ?? encounter.items[0];

  const unresolvedFlags = encounter.items.filter(
    (i) => i.aiStatus === "flagged" && !decisions[i.id],
  ).length;

  const agreementPct = useMemo(() => {
    const decided = Object.values(decisions);
    if (decided.length === 0) return null;
    const agreed = decided.filter((d) => d.action === "approved").length;
    return Math.round((agreed / decided.length) * 100);
  }, [decisions]);

  const handleSelectItem = (id: string) => {
    const item = encounter.items.find((i) => i.id === id);
    if (!item) return;
    setSelectedId(id);
    setOverridePickerOpen(false);
    if (item.noteField) {
      setLeftTab("note");
    } else {
      setLeftTab("transcript");
      if (item.timeSec !== undefined) setAudioSec(item.timeSec);
    }
  };

  const handleApprove = () => {
    setDecisions((prev) => ({ ...prev, [selectedId]: { action: "approved" } }));
    setOverridePickerOpen(false);
  };

  const handleOverride = (reason: string) => {
    setDecisions((prev) => ({
      ...prev,
      [selectedId]: { action: "overridden", reason },
    }));
    setOverridePickerOpen(false);
  };

  return (
    <div className="min-h-screen bg-paper text-ink">
      <header className="border-b border-rule bg-paper sticky top-0 z-20">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-3.5 sm:px-8">
          <div className="flex flex-wrap items-baseline gap-3">
            <Link to="/faculty/queue" className="font-serif text-base font-medium text-ink">
              ← Triage Queue
            </Link>
            <span className="font-stamp text-[11px] uppercase tracking-wider text-ink-muted">
              {encounter.studentId} · {encounter.caseTitle} ({encounter.patientLabel})
            </span>
          </div>

          <div className="flex items-center gap-3">
            {agreementPct !== null && (
              <span className="font-stamp text-xs text-accent">
                AI–FACULTY AGREEMENT: {agreementPct}%
              </span>
            )}
            <Badge variant={released ? "verified" : "triage"}>
              {released ? "RELEASED TO STUDENT" : "AWAITING FACULTY RELEASE"}
            </Badge>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-5 py-8 sm:px-8 space-y-6">
        {/* Instant 4-Cell Clinical Decision Snapshot */}
        <dl className="grid grid-cols-2 lg:grid-cols-4 border border-rule bg-paper-elevated divide-y lg:divide-y-0 lg:divide-x divide-rule reveal reveal-1">
          <div className="p-4">
            <dt className="font-stamp text-[10px] uppercase tracking-wider text-ink-muted">
              STUDENT &amp; STATION
            </dt>
            <dd className="text-sm font-medium text-ink mt-1">
              {encounter.studentId} · {encounter.cohort}
            </dd>
            <p className="text-xs text-ink-muted mt-0.5">
              {encounter.caseTitle} ({formatTime(encounter.durationSec)})
            </p>
          </div>
          <div className="p-4">
            <dt className="font-stamp text-[10px] uppercase tracking-wider text-ink-muted">
              EVIDENCE COVERAGE
            </dt>
            <dd className="text-sm font-medium text-ink mt-1">
              {encounter.items.filter((i) => i.aiStatus === "met").length} / {encounter.items.length}{" "}
              AI Verified
            </dd>
            <p className="text-xs text-ink-muted mt-0.5">
              {encounter.items.filter((i) => i.aiStatus !== "met").length} needing faculty check
            </p>
          </div>
          <div className="p-4">
            <dt className="font-stamp text-[10px] uppercase tracking-wider text-ink-muted">
              AI SUGGESTED BAND
            </dt>
            <dd className="text-sm font-medium text-ink mt-1">{encounter.aiDraft.suggestedBand}</dd>
            <p className="text-[11px] font-stamp text-highlight mt-0.5">AI DRAFT · AWAITING REVIEW</p>
          </div>
          <div className="p-4">
            <dt className="font-stamp text-[10px] uppercase tracking-wider text-ink-muted">
              FACULTY FINAL BAND
            </dt>
            <dd className="mt-1">
              <select
                value={finalBand}
                onChange={(e) => setFinalBand(e.target.value)}
                aria-label="Faculty final formative band"
                className="w-full border border-rule-strong bg-paper px-2 py-1 text-xs font-stamp text-ink focus:border-accent focus:outline-none"
              >
                <option value="Distinction">Distinction</option>
                <option value="Proficient — Targeted Follow-Up">Proficient — Targeted Follow-Up</option>
                <option value="Developing — Review Emotional Pacing">Developing — Review Emotional Pacing</option>
                <option value="Needs Guided Remediation">Needs Guided Remediation</option>
              </select>
            </dd>
          </div>
        </dl>

        {/* AI-Generated Pre-Grade Summary & Overall Feedback Suggestion Banner */}
        <section className="border border-rule bg-paper-elevated p-6 space-y-4 reveal reveal-1">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule pb-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <Badge variant="triage">{encounter.aiDraft.label}</Badge>
              <span className="font-stamp text-xs text-ink">
                SUGGESTED BAND: <strong>{encounter.aiDraft.suggestedBand}</strong>
              </span>
            </div>
            <span className="font-stamp text-[11px] text-ink-muted">
              HIDDEN FROM STUDENT UNTIL RELEASED
            </span>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="space-y-1.5">
              <p className="type-label text-ink-muted">AI Transcript Summary</p>
              <p className="text-sm leading-relaxed text-ink">
                {encounter.aiDraft.transcriptSummary}
              </p>
            </div>

            <label className="block space-y-1.5">
              <span className="type-label text-ink-muted">
                Overall Formative Feedback (AI Draft — Edit Before Release)
              </span>
              <textarea
                rows={3}
                value={feedbackDraft}
                onChange={(e) => setFeedbackDraft(e.target.value)}
                className="w-full border border-rule-strong bg-paper px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
              />
            </label>
          </div>
        </section>

        {/* 60/40 Glass-Box Split-Screen Verifier */}
        <SplitPane
          left={
            <div className="space-y-5">
              <div className="flex items-center justify-between border-b border-rule pb-2.5">
                <div className="flex items-center gap-4">
                  <button
                    type="button"
                    onClick={() => setLeftTab("transcript")}
                    className={
                      leftTab === "transcript"
                        ? "font-stamp text-xs uppercase tracking-wider text-ink border-b-2 border-accent pb-1 cursor-pointer"
                        : "font-stamp text-xs uppercase tracking-wider text-ink-muted hover:text-ink pb-1 cursor-pointer"
                    }
                  >
                    Transcript ({encounter.transcript.length} turns)
                  </button>
                  <button
                    type="button"
                    onClick={() => setLeftTab("note")}
                    className={
                      leftTab === "note"
                        ? "font-stamp text-xs uppercase tracking-wider text-ink border-b-2 border-accent pb-1 cursor-pointer"
                        : "font-stamp text-xs uppercase tracking-wider text-ink-muted hover:text-ink pb-1 cursor-pointer"
                    }
                  >
                    Post-Encounter Note
                  </button>
                </div>
                <span className="font-stamp text-[11px] text-ink-muted">
                  VERBATIM EVIDENCE VIEWER
                </span>
              </div>

              {leftTab === "transcript" ? (
                <ol className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
                  {encounter.transcript.map((turn) => {
                    const isCited = selectedItem.turnIndex === turn.index;
                    return (
                      <li
                        key={turn.index}
                        onClick={() => setAudioSec(turn.startSec)}
                        className={
                          isCited
                            ? "border-l-2 border-accent bg-accent-tint/80 pl-4 pr-3 py-2.5 cursor-pointer"
                            : "border-l-2 border-transparent pl-4 pr-3 py-1.5 hover:bg-paper-recessed/40 cursor-pointer"
                        }
                      >
                        <div className="flex items-baseline justify-between gap-2 mb-0.5">
                          <span className="font-stamp text-[11px] text-ink-muted">
                            {formatTime(turn.startSec)} · {turn.speaker}
                          </span>
                          {isCited && (
                            <Badge variant="verified">VERIFIED · {formatTime(turn.startSec)}</Badge>
                          )}
                        </div>
                        <p className="type-transcript text-ink">“{turn.text}”</p>
                      </li>
                    );
                  })}
                </ol>
              ) : (
                <div className="space-y-4 text-sm">
                  <div className="border border-rule bg-paper-elevated p-4 space-y-1">
                    <p className="type-label text-ink-muted">Problem Representation</p>
                    <p className="text-ink leading-relaxed">{encounter.note.problemRepresentation}</p>
                  </div>
                  <div
                    className={
                      selectedItem.noteField === "differential"
                        ? "border-l-2 border-accent bg-accent-tint/70 p-4 space-y-1.5"
                        : "border border-rule bg-paper-elevated p-4 space-y-1.5"
                    }
                  >
                    <div className="flex items-center justify-between">
                      <p className="type-label text-ink-muted">Prioritized Differential</p>
                      {selectedItem.noteField === "differential" && (
                        <Badge variant="verified">VERIFIED IN NOTE</Badge>
                      )}
                    </div>
                    <ol className="list-decimal list-inside space-y-1 text-ink">
                      {encounter.note.differential.map((d, i) => (
                        <li key={i}>{d}</li>
                      ))}
                    </ol>
                  </div>
                  <div className="border border-rule bg-paper-elevated p-4 space-y-1">
                    <p className="type-label text-ink-muted">Initial Workup</p>
                    <p className="text-ink">{encounter.note.tests.join(" · ")}</p>
                  </div>
                  <div className="border border-rule bg-paper-elevated p-4 space-y-1">
                    <p className="type-label text-ink-muted">Student Uncertainty &amp; Reflection</p>
                    <p className="text-ink italic">“{encounter.note.uncertainty}”</p>
                  </div>
                </div>
              )}

              <AudioPlayer
                durationSec={encounter.durationSec}
                currentSec={audioSec}
                playing={playing}
                onTogglePlay={() => setPlaying((p) => !p)}
                onSeek={setAudioSec}
              />
            </div>
          }
          right={
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="type-label text-ink-muted">Rubric adjudication</span>
                <span className="font-stamp text-xs text-ink-muted">
                  {Object.keys(decisions).length} / {encounter.items.length} REVIEWED
                </span>
              </div>

              <div className="space-y-2.5">
                {encounter.items.map((item) => {
                  const active = item.id === selectedId;
                  const dec = decisions[item.id];
                  const variant =
                    dec?.action === "overridden"
                      ? "override"
                      : dec?.action === "approved"
                        ? "verified"
                        : item.aiStatus === "flagged" || item.aiStatus === "not_found"
                          ? "triage"
                          : "verified";
                  const label =
                    dec?.action === "overridden"
                      ? `OVERRIDDEN · ${dec.reason}`
                      : dec?.action === "approved"
                        ? "APPROVED"
                        : item.aiStatus === "flagged"
                          ? "FLAGGED · DECIDE"
                          : item.aiStatus === "not_found"
                            ? "NOT FOUND"
                            : "AI VERIFIED";

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelectItem(item.id)}
                      className={
                        active
                          ? "w-full text-left border border-ink bg-paper-elevated p-3.5 space-y-1.5 cursor-pointer"
                          : "w-full text-left border border-rule bg-transparent hover:border-rule-strong p-3.5 space-y-1.5 cursor-pointer"
                      }
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-stamp text-[11px] uppercase tracking-wider text-ink-muted">
                          {item.domain}
                        </span>
                        <Badge variant={variant}>{label}</Badge>
                      </div>
                      <p className="font-serif text-[15px] leading-snug text-ink">
                        {item.criterion}
                      </p>
                      <p className="text-xs text-ink-muted">{item.rationale}</p>
                    </button>
                  );
                })}
              </div>

              {/* Adjudication Controls */}
              <div className="border-t border-rule pt-3 space-y-3">
                <div className="flex items-center gap-2">
                  <Button size="sm" variant="primary" className="flex-1" onClick={handleApprove}>
                    Approve AI Finding
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    className="flex-1"
                    onClick={() => setOverridePickerOpen((o) => !o)}
                  >
                    Override
                  </Button>
                </div>

                {overridePickerOpen && (
                  <div className="border border-rule bg-paper-recessed/60 p-3 space-y-2">
                    <p className="font-stamp text-[10px] uppercase tracking-wider text-ink-muted">
                      Select override reason (logged for AI calibration):
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {OVERRIDE_REASONS.map((r) => (
                        <Button
                          key={r}
                          size="sm"
                          variant="secondary"
                          onClick={() => handleOverride(r)}
                        >
                          {r}
                        </Button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Release Gate */}
                <div className="border-t border-rule pt-3 space-y-2">
                  {unresolvedFlags > 0 && (
                    <p className="text-xs font-stamp text-highlight">
                      Resolve {unresolvedFlags} flagged item(s) before releasing feedback.
                    </p>
                  )}
                  <Button
                    variant="primary"
                    size="lg"
                    className="w-full"
                    disabled={unresolvedFlags > 0 || released}
                    onClick={() => setReleased(true)}
                  >
                    {released ? "Feedback Released to Student" : "Release Feedback to Student"}
                  </Button>
                  {released && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="w-full"
                      onClick={() => navigate("/faculty/queue")}
                    >
                      Return to Triage Queue
                    </Button>
                  )}
                </div>
              </div>
            </div>
          }
        />
      </main>
    </div>
  );
}

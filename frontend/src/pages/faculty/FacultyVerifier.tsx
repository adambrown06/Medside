import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SplitPane } from "@/components/ui/split-pane";
import { AudioPlayer, formatTime } from "@/components/ui/audio-player";
import {
  OVERRIDE_REASONS,
  getEvidenceLinks,
  rubricStatus,
  type RubricDecision,
  type RubricStatus,
} from "@/data/facultyQueue";
import {
  applyAiGradeToEncounter,
  getEncounterById,
  regradeEncounter,
  releaseEncounterReview,
  type NoteSectionFeedback,
  type NoteSectionKey,
  type PinTag,
  type TimestampPin,
} from "@/data/encounterStore";
import { api } from "@/lib/api";

const PIN_TAGS: PinTag[] = ["Strength", "Missed Opportunity", "Empathy Cue", "Follow-Up"];
const NOTE_TAGS = ["Clear Synthesis", "Needs Detail", "Strong Differential", "Expand Workup"];

const NOTE_SECTIONS: Array<{ key: NoteSectionKey; title: string }> = [
  { key: "problemRepresentation", title: "Problem Representation" },
  { key: "differential", title: "Prioritized Differential" },
  { key: "tests", title: "Initial Workup" },
  { key: "uncertainty", title: "Student Uncertainty & Reflection" },
];

export function FacultyVerifier() {
  const { encounterId } = useParams<{ encounterId: string }>();
  const navigate = useNavigate();
  const facultyId = sessionStorage.getItem("crs_faculty_id") || "Dr. Elena Vance, MD";

  const [encounter, setEncounter] = useState(() =>
    encounterId ? getEncounterById(encounterId) : undefined,
  );

  const [leftTab, setLeftTab] = useState<"transcript" | "note">("transcript");
  const [selectedId, setSelectedId] = useState(encounter?.items[0]?.id ?? "");
  const [audioSec, setAudioSec] = useState(encounter?.items[0]?.timeSec ?? 0);
  const [playing, setPlaying] = useState(false);
  const [audioSrc, setAudioSrc] = useState<string | null>(encounter?.audioDataUrl ?? null);
  const [audioPurged, setAudioPurged] = useState(false);

  // Fetch recorded ElevenLabs audio from backend if available
  useEffect(() => {
    if (!encounterId) return;
    let revokedUrl: string | null = null;
    void api
      .fetchAudioBlobUrl(encounterId)
      .then((url) => {
        if (url) {
          revokedUrl = url;
          setAudioSrc(url);
        }
      })
      .catch(() => {});
    return () => {
      if (revokedUrl) URL.revokeObjectURL(revokedUrl);
    };
  }, [encounterId]);

  const handlePurgeAudio = () => {
    if (!encounterId) return;
    setPlaying(false);
    setAudioSrc(null);
    setAudioPurged(true);
    void api.purgeAudio(encounterId).catch(() => {});
  };

  const [decisions, setDecisions] = useState<
    Record<string, RubricDecision>
  >(() => encounter?.review?.decisions ?? {});
  const [aiFeedbackOpen, setAiFeedbackOpen] = useState(false);
  const [pickingEvidence, setPickingEvidence] = useState(false);
  const [regrading, setRegrading] = useState(false);
  const [aiCalibrationFeedback, setAiCalibrationFeedback] = useState(
    encounter?.review?.aiCalibrationFeedback ?? "",
  );
  const [finalBand, setFinalBand] = useState(
    encounter?.review?.finalBand ?? encounter?.aiDraft.suggestedBand ?? "Proficient — Targeted Follow-Up",
  );
  const [gradeLabel, setGradeLabel] = useState(
    encounter?.review?.gradeLabel ?? encounter?.suggestedGrade ?? "Pass · Proficient",
  );
  const [feedbackDraft, setFeedbackDraft] = useState(
    encounter?.review?.overallFeedback ?? encounter?.aiDraft.overallFeedback ?? "",
  );
  const [released, setReleased] = useState(encounter?.status === "released");

  // Timestamped Transcript Coaching Pins
  const [pins, setPins] = useState<TimestampPin[]>(() => encounter?.review?.transcriptPins ?? []);
  const [pinningTurn, setPinningTurn] = useState<number | null>(null);
  const [pinTag, setPinTag] = useState<PinTag>("Strength");
  const [pinText, setPinText] = useState("");

  // Post-Encounter Note Section Feedback
  const [noteFeedback, setNoteFeedback] = useState<
    Partial<Record<NoteSectionKey, NoteSectionFeedback>>
  >(() => encounter?.review?.noteFeedback ?? {});
  const [editingNoteSection, setEditingNoteSection] = useState<NoteSectionKey | null>(null);
  const [noteTag, setNoteTag] = useState(NOTE_TAGS[0]);
  const [noteCommentText, setNoteCommentText] = useState("");

  const turnRefs = useRef<Record<number, HTMLLIElement | null>>({});

  const transcript = encounter?.transcript ?? [];
  const items = encounter?.items ?? [];

  // Derive timeline duration directly from the final transcript turn so slider never overshoots
  const timelineDurationSec = useMemo(
    () =>
      transcript.length > 0
        ? Math.max(...transcript.map((t) => t.endSec))
        : (encounter?.durationSec ?? 60),
    [transcript, encounter?.durationSec],
  );

  const selectedItem = items.find((i) => i.id === selectedId) ?? items[0];

  const activeTurnIndex = useMemo(() => {
    const idx = transcript.findIndex((t) => audioSec >= t.startSec && audioSec <= t.endSec);
    return idx === -1 ? Math.max(0, transcript.length - 1) : idx;
  }, [audioSec, transcript]);

  useEffect(() => {
    if (leftTab !== "transcript") return;
    const el = turnRefs.current[activeTurnIndex];
    if (el) el.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [activeTurnIndex, leftTab]);

  const handleSeek = useCallback(
    (sec: number) => {
      const clamped = Math.max(0, Math.min(sec, timelineDurationSec));
      setAudioSec(clamped);
      const turn = transcript.find((t) => clamped >= t.startSec && clamped <= t.endSec);
      if (turn) {
        const linked = items.find((i) => i.turnIndex === turn.index);
        if (linked) setSelectedId(linked.id);
      }
    },
    [items, transcript, timelineDurationSec],
  );

  if (!encounter) {
    return (
      <div className="min-h-screen bg-paper flex items-center justify-center px-5">
        <div className="max-w-md w-full border border-rule bg-paper-elevated p-8 space-y-4">
          <p className="type-label text-highlight">Encounter Not Found</p>
          <h1 className="type-heading">This encounter could not be loaded.</h1>
          <Link to="/faculty/queue">
            <Button variant="secondary" size="sm">
              Return to Review Queue
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  const unresolvedFlags = items.filter((i) => rubricStatus(i.aiStatus, decisions[i.id]) === "flagged").length;
  const noteCommentCount = Object.keys(noteFeedback).length;

  const handleSelectItem = (id: string) => {
    const item = items.find((i) => i.id === id);
    if (!item) return;
    setSelectedId(id);
    setAiFeedbackOpen(false);
    setPickingEvidence(false);
    setPlaying(false);
    if (item.noteField) {
      setLeftTab("note");
    } else {
      setLeftTab("transcript");
      const linked = getEvidenceLinks(decisions[id]);
      const targetSec = linked.length > 0 ? linked[0].timeSec : item.timeSec;
      if (targetSec !== undefined) setAudioSec(Math.min(targetSec, timelineDurationSec));
    }
  };

  const handleSetStatus = (id: string, status: RubricStatus) => {
    const item = items.find((i) => i.id === id);
    const aiInitial = item ? rubricStatus(item.aiStatus) : status;
    const nextDecisions: Record<string, RubricDecision> = {
      ...decisions,
      [id]: { ...decisions[id], action: status },
    };
    setDecisions(nextDecisions);

    // Automatically update suggested band & grade based on current rubric statuses
    const verifiedCount = items.filter(
      (i) => rubricStatus(i.aiStatus, nextDecisions[i.id]) === "verified",
    ).length;
    const hasFlagged = items.some(
      (i) => rubricStatus(i.aiStatus, nextDecisions[i.id]) === "flagged",
    );
    const ratio = items.length > 0 ? verifiedCount / items.length : 0;
    const isDn = items.some((i) => i.id.startsWith("dn-"));

    if (!hasFlagged && ratio >= 0.9) {
      setFinalBand("Entrustable — Complete & Empathetic");
      setGradeLabel("Honors · Distinction");
    } else if (!hasFlagged && ratio >= 0.6) {
      setFinalBand("Proficient — Targeted Follow-Up");
      setGradeLabel("Pass · Proficient");
    } else if (ratio >= 0.4) {
      setFinalBand(
        isDn ? "Developing — Review Emotional Pacing" : "Developing — Review Interview Breadth",
      );
      setGradeLabel("Borderline · Developing");
    } else {
      setFinalBand("Needs Remediation — Incomplete Assessment");
      setGradeLabel("Needs Remediation");
    }

    if (status !== aiInitial) {
      setAiFeedbackOpen(true);
    }
  };

  const handleSetAiReason = (id: string, reason: string) => {
    const item = items.find((i) => i.id === id);
    setDecisions((prev) => {
      const currentAction = prev[id]?.action ?? (item ? rubricStatus(item.aiStatus) : "verified");
      const nextReason = prev[id]?.reason === reason ? undefined : reason;
      return {
        ...prev,
        [id]: { ...prev[id], action: currentAction, reason: nextReason },
      };
    });
  };

  const handleSetAiNote = (id: string, note: string) => {
    const item = items.find((i) => i.id === id);
    setDecisions((prev) => {
      const currentAction = prev[id]?.action ?? (item ? rubricStatus(item.aiStatus) : "verified");
      return {
        ...prev,
        [id]: { ...prev[id], action: currentAction, note },
      };
    });
  };

  const handleToggleEvidence = (turnIndex: number, timeSec: number, quote: string) => {
    if (!selectedItem) return;
    const id = selectedItem.id;
    setDecisions((prev) => {
      const existing = prev[id];
      const currentLinks = getEvidenceLinks(existing);
      const isAiTurn = selectedItem.turnIndex === turnIndex;
      const isAiActive = isAiTurn && !existing?.unlinkedAiEvidence;

      if (isAiActive) {
        const nextLinks = currentLinks.filter((l) => l.turnIndex !== turnIndex);
        return {
          ...prev,
          [id]: {
            ...existing,
            action: existing?.action ?? rubricStatus(selectedItem.aiStatus),
            unlinkedAiEvidence: true,
            evidenceLinks: nextLinks,
            evidenceTurnIndex: nextLinks[0]?.turnIndex,
            evidenceTimeSec: nextLinks[0]?.timeSec,
            evidenceQuote: nextLinks[0]?.quote,
          },
        };
      }

      const exists = currentLinks.some((l) => l.turnIndex === turnIndex);
      const nextLinks = exists
        ? currentLinks.filter((l) => l.turnIndex !== turnIndex)
        : [...currentLinks, { turnIndex, timeSec, quote }].sort((a, b) => a.turnIndex - b.turnIndex);
      return {
        ...prev,
        [id]: {
          ...existing,
          action: existing?.action ?? rubricStatus(selectedItem.aiStatus),
          unlinkedAiEvidence: isAiTurn ? false : existing?.unlinkedAiEvidence,
          evidenceLinks: nextLinks,
          evidenceTurnIndex: nextLinks[0]?.turnIndex,
          evidenceTimeSec: nextLinks[0]?.timeSec,
          evidenceQuote: nextLinks[0]?.quote,
        },
      };
    });
    setAudioSec(Math.min(timeSec, timelineDurationSec));
  };

  const handleRemoveEvidence = (id: string, turnIndex: number) => {
    setDecisions((prev) => {
      const existing = prev[id];
      if (!existing) return prev;
      const nextLinks = getEvidenceLinks(existing).filter((l) => l.turnIndex !== turnIndex);
      return {
        ...prev,
        [id]: {
          ...existing,
          evidenceLinks: nextLinks,
          evidenceTurnIndex: nextLinks[0]?.turnIndex,
          evidenceTimeSec: nextLinks[0]?.timeSec,
          evidenceQuote: nextLinks[0]?.quote,
        },
      };
    });
  };

  const handleRegradeWithAi = async () => {
    if (!encounter || released || regrading) return;
    setRegrading(true);
    try {
      const graded = await api.gradeEncounter({
        case_title: encounter.caseTitle,
        student_id: encounter.studentId,
        transcript: encounter.transcript.map((t) => ({
          index: t.index,
          speaker: t.speaker,
          text: t.text,
          start_sec: t.startSec,
        })),
        note: {
          problem_representation: encounter.note.problemRepresentation,
          differential: encounter.note.differential,
          tests: encounter.note.tests,
          uncertainty: encounter.note.uncertainty,
        },
        items: encounter.items.map((i) => ({
          id: i.id,
          domain: i.domain,
          criterion: i.criterion,
          source: i.noteField ? "note" : "transcript",
        })),
      });
      const updated = applyAiGradeToEncounter(encounter.id, graded);
      if (updated) {
        setEncounter(updated);
        setDecisions({});
        setFinalBand(updated.aiDraft.suggestedBand);
        setGradeLabel(updated.suggestedGrade ?? "Pass · Proficient");
        setFeedbackDraft(updated.aiDraft.overallFeedback);
      }
    } catch {
      const updated = regradeEncounter(encounter.id);
      if (updated) {
        setEncounter(updated);
        setDecisions({});
        setFinalBand(updated.aiDraft.suggestedBand);
        setGradeLabel(updated.suggestedGrade ?? "Pass · Proficient");
        setFeedbackDraft(updated.aiDraft.overallFeedback);
      }
    } finally {
      setRegrading(false);
    }
  };

  const handleSavePin = (turnIndex: number, timeSec: number) => {
    const cleaned = pinText.trim();
    if (!cleaned) return;
    setPins((prev) => [
      ...prev,
      { id: `${turnIndex}-${Date.now()}`, turnIndex, timeSec, tag: pinTag, note: cleaned },
    ]);
    setPinText("");
    setPinningTurn(null);
  };

  const handleSaveNoteComment = (section: NoteSectionKey) => {
    const cleaned = noteCommentText.trim();
    if (!cleaned) return;
    setNoteFeedback((prev) => ({
      ...prev,
      [section]: { section, tag: noteTag, comment: cleaned },
    }));
    setNoteCommentText("");
    setEditingNoteSection(null);
  };

  const handleAppendPinsToFeedback = () => {
    if (pins.length === 0) return;
    const summaryLines = pins
      .map((p) => `[${formatTime(p.timeSec)} · ${p.tag}] ${p.note}`)
      .join("\n");
    setFeedbackDraft((prev) => `${prev.trim()}\n\nTimestamped coaching notes:\n${summaryLines}`);
  };

  const handleRelease = () => {
    if (unresolvedFlags > 0 || released) return;
    const earnedPoints = items.reduce(
      (sum, item) => sum + (rubricStatus(item.aiStatus, decisions[item.id]) === "verified" ? 1 : 0),
      0,
    );

    releaseEncounterReview(encounter.id, {
      reviewedBy: facultyId,
      reviewedAt: "Just now",
      finalBand,
      gradeLabel,
      earnedPoints,
      possiblePoints: items.length,
      overallFeedback: feedbackDraft.trim(),
      decisions,
      transcriptPins: pins,
      noteFeedback,
      aiCalibrationFeedback: aiCalibrationFeedback.trim() || undefined,
    });
    void api
      .releaseReview(encounter.id, {
        action: "release",
        comment: feedbackDraft.trim(),
        reviewed_by: facultyId,
        final_band: finalBand,
        transcript_pins: pins.map((p) => ({
          id: p.id,
          turn_index: p.turnIndex,
          time_sec: p.timeSec,
          tag: p.tag,
          note: p.note,
        })),
        note_feedback: Object.values(noteFeedback).filter(Boolean),
      })
      .catch(() => {});
    setReleased(true);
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
            <span className="hidden md:inline font-stamp text-[11px] text-ink-muted">
              REVIEWER: <strong className="text-ink">{facultyId}</strong>
            </span>
            {!released && (
              <Button
                type="button"
                size="sm"
                variant="secondary"
                disabled={regrading}
                onClick={() => void handleRegradeWithAi()}
              >
                {regrading ? "Regrading with AI…" : "Regrade with AI"}
              </Button>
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
              {encounter.caseTitle} ({formatTime(timelineDurationSec)})
            </p>
          </div>
          <div className="p-4">
            <dt className="font-stamp text-[10px] uppercase tracking-wider text-ink-muted">
              EVIDENCE &amp; COACHING
            </dt>
            <dd className="text-sm font-medium text-ink mt-1">
              {items.filter((i) => rubricStatus(i.aiStatus, decisions[i.id]) === "verified").length} /{" "}
              {items.length} Rubric Criteria Met
            </dd>
            <p className="text-xs text-ink-muted mt-0.5">
              {pins.length} transcript pin(s) · {noteCommentCount} note comment(s)
            </p>
          </div>
          <div className="p-4">
            <dt className="font-stamp text-[10px] uppercase tracking-wider text-ink-muted">
              AI SUGGESTED BAND
            </dt>
            <dd className="text-sm font-medium text-ink mt-1">{encounter.aiDraft.suggestedBand}</dd>
            <p className="text-[11px] font-stamp text-highlight mt-0.5">AI DRAFT · AWAITING REVIEW</p>
          </div>
          <div className="p-4 space-y-1.5">
            <dt className="font-stamp text-[10px] uppercase tracking-wider text-ink-muted">
              FACULTY FINAL GRADE &amp; BAND
            </dt>
            <dd className="space-y-1.5">
              <select
                value={gradeLabel}
                disabled={released}
                onChange={(e) => setGradeLabel(e.target.value)}
                aria-label="Faculty formative grade"
                className="w-full border border-rule-strong bg-paper px-2 py-1 text-xs font-stamp text-ink focus:border-accent focus:outline-none disabled:opacity-60"
              >
                <option value="Honors · Distinction">Honors · Distinction</option>
                <option value="Pass · Proficient">Pass · Proficient</option>
                <option value="Borderline · Developing">Borderline · Developing</option>
                <option value="Needs Remediation">Needs Remediation</option>
              </select>
              <select
                value={finalBand}
                disabled={released}
                onChange={(e) => setFinalBand(e.target.value)}
                aria-label="Faculty final formative band"
                className="w-full border border-rule bg-paper px-2 py-1 text-[11px] font-stamp text-ink-muted focus:border-accent focus:outline-none disabled:opacity-60"
              >
                <option value="Distinction">Distinction</option>
                <option value="Proficient — Strong Reasoning">Proficient — Strong Reasoning</option>
                <option value="Proficient — Targeted Follow-Up">Proficient — Targeted Follow-Up</option>
                <option value="Developing — Review Emotional Pacing">Developing — Review Emotional Pacing</option>
                <option value="Developing — Review Interview Breadth">Developing — Review Interview Breadth</option>
                <option value="Needs Guided Remediation">Needs Guided Remediation</option>
              </select>
            </dd>
          </div>
        </dl>

        {/* AI-Generated Pre-Grade Summary & Editable Overall Feedback */}
        <section className="border border-rule bg-paper-elevated p-6 space-y-4 reveal reveal-1">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule pb-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <Badge variant="triage">{encounter.aiDraft.label}</Badge>
              <span className="font-stamp text-xs text-ink">
                FINAL BAND: <strong>{finalBand}</strong>
              </span>
            </div>
            <span className="font-stamp text-[11px] text-ink-muted">
              {released
                ? `SIGNED OFF BY ${encounter.review?.reviewedBy ?? facultyId}`
                : "HIDDEN FROM STUDENT UNTIL RELEASED"}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="space-y-1.5">
              <p className="type-label text-ink-muted">AI Transcript Summary</p>
              <p className="text-sm leading-relaxed text-ink">
                {encounter.aiDraft.transcriptSummary}
              </p>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="type-label text-ink-muted">
                  Overall Formative Feedback (Editable)
                </span>
                {pins.length > 0 && !released && (
                  <button
                    type="button"
                    onClick={handleAppendPinsToFeedback}
                    className="link-rule font-stamp text-[11px] uppercase tracking-wider text-accent cursor-pointer"
                  >
                    + Insert {pins.length} Pin(s)
                  </button>
                )}
              </div>
              <textarea
                rows={3}
                disabled={released}
                value={feedbackDraft}
                onChange={(e) => setFeedbackDraft(e.target.value)}
                className="w-full border border-rule-strong bg-paper px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none disabled:opacity-70"
              />
            </div>
          </div>
        </section>

        {/* 60/40 Glass-Box Split-Screen Verifier */}
        <SplitPane
          left={
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule pb-2.5">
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
                    Transcript ({transcript.length} turns)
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
                    Post-Encounter Note ({noteCommentCount})
                  </button>
                </div>
                <span className="font-stamp text-[11px] text-ink-muted">
                  {leftTab === "transcript"
                    ? `ACTIVE TURN ${String(activeTurnIndex + 1).padStart(2, "0")} · CLICK ANY TURN TO TAG`
                    : "CLICK + COMMENT ON ANY NOTE SECTION"}
                </span>
              </div>

              {leftTab === "transcript" ? (
                <div className="space-y-2">
                  {pickingEvidence && selectedItem && !released && (
                    <div className="flex flex-wrap items-center justify-between gap-2 border border-accent bg-accent-tint px-3 py-2 text-xs">
                      <span className="font-stamp text-accent">
                        CLICK ANY STUDENT LINES TO TAG FOR: {selectedItem.domain.toUpperCase()}
                      </span>
                      <button
                        type="button"
                        onClick={() => setPickingEvidence(false)}
                        className="font-stamp text-[10px] uppercase tracking-wider bg-accent text-paper-elevated px-2.5 py-0.5 cursor-pointer"
                      >
                        Done
                      </button>
                    </div>
                  )}
                  <ol className="space-y-3 max-h-[440px] overflow-y-auto pr-1">
                    {transcript.map((turn) => {
                      const isCurrentTime = turn.index === activeTurnIndex;
                      const selectedDec = selectedItem ? decisions[selectedItem.id] : undefined;
                      const linkedList = getEvidenceLinks(selectedDec);
                      const isFacultyTagged = linkedList.some((l) => l.turnIndex === turn.index);
                      const isAiCited =
                        !selectedDec?.unlinkedAiEvidence && selectedItem?.turnIndex === turn.index;
                      const isCited = isFacultyTagged || isAiCited;
                      const turnPins = pins.filter((p) => p.turnIndex === turn.index);
                      const isComposing = pinningTurn === turn.index;

                      return (
                        <li
                          key={turn.index}
                          ref={(el) => {
                            turnRefs.current[turn.index] = el;
                          }}
                          onClick={() => {
                            if (pickingEvidence && !released && selectedItem && turn.speaker === "STUDENT") {
                              handleToggleEvidence(turn.index, turn.startSec, turn.text);
                            } else {
                              handleSeek(turn.startSec);
                            }
                          }}
                          className={
                            isCited
                              ? "border-l-2 border-accent bg-accent-tint/80 pl-4 pr-3 py-2.5 cursor-pointer transition-colors"
                              : pickingEvidence && turn.speaker === "STUDENT"
                                ? "border-l-2 border-accent/40 bg-paper-elevated hover:bg-accent-tint/50 pl-4 pr-3 py-2.5 cursor-pointer transition-colors"
                                : isCurrentTime
                                  ? "border-l-2 border-ink bg-paper-recessed/70 pl-4 pr-3 py-2.5 cursor-pointer transition-colors"
                                  : "border-l-2 border-transparent pl-4 pr-3 py-2 hover:bg-paper-recessed/35 cursor-pointer transition-colors"
                          }
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                            <div className="flex items-center gap-2">
                              <span className="font-stamp text-[11px] text-ink-muted">
                                {formatTime(turn.startSec)} · {turn.speaker}
                              </span>
                              {isCurrentTime && (
                                <span className="font-stamp text-[10px] uppercase tracking-wider text-ink font-medium">
                                  NOW PLAYING
                                </span>
                              )}
                              {isCited && (
                                <Badge variant="verified">
                                  EVIDENCE LINKED · {formatTime(turn.startSec)}
                                </Badge>
                              )}
                            </div>

                            {!released && (
                              <div className="flex items-center gap-3">
                                {selectedItem && turn.speaker === "STUDENT" && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleToggleEvidence(turn.index, turn.startSec, turn.text);
                                    }}
                                    className={
                                      isCited
                                        ? "font-stamp text-[10px] uppercase tracking-wider bg-accent text-paper-elevated px-2 py-0.5 cursor-pointer"
                                        : pickingEvidence
                                          ? "font-stamp text-[10px] uppercase tracking-wider border border-accent text-accent px-2 py-0.5 hover:bg-accent hover:text-paper-elevated cursor-pointer"
                                          : "font-stamp text-[10px] uppercase tracking-wider text-ink-muted hover:text-accent cursor-pointer"
                                    }
                                  >
                                    {isCited ? "Linked ✓" : "+ Evidence"}
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setAudioSec(turn.startSec);
                                    setPinningTurn(isComposing ? null : turn.index);
                                  }}
                                  className="font-stamp text-[10px] uppercase tracking-wider text-accent hover:underline cursor-pointer"
                                >
                                  {isComposing ? "Cancel" : `+ Tag @ ${formatTime(turn.startSec)}`}
                                </button>
                              </div>
                            )}
                          </div>

                        <p className="type-transcript text-ink">“{turn.text}”</p>

                        {turnPins.length > 0 && (
                          <div className="mt-2 space-y-1.5">
                            {turnPins.map((p) => (
                              <div
                                key={p.id}
                                onClick={(e) => e.stopPropagation()}
                                className="flex items-baseline justify-between gap-2 border border-ink/20 bg-paper-elevated px-2.5 py-1.5 text-xs"
                              >
                                <div>
                                  <span className="font-stamp text-[10px] uppercase tracking-wider text-accent mr-2">
                                    FACULTY · {p.tag}
                                  </span>
                                  <span className="text-ink">{p.note}</span>
                                </div>
                                {!released && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setPins((prev) => prev.filter((x) => x.id !== p.id))
                                    }
                                    className="font-stamp text-[10px] text-ink-muted hover:text-highlight cursor-pointer"
                                  >
                                    Remove
                                  </button>
                                )}
                              </div>
                            ))}
                          </div>
                        )}

                        {isComposing && !released && (
                          <div
                            onClick={(e) => e.stopPropagation()}
                            className="mt-2.5 border border-ink bg-paper-elevated p-3 space-y-2.5"
                          >
                            <div className="flex flex-wrap items-center gap-1.5">
                              {PIN_TAGS.map((tag) => (
                                <button
                                  key={tag}
                                  type="button"
                                  onClick={() => setPinTag(tag)}
                                  className={
                                    pinTag === tag
                                      ? "px-2 py-0.5 font-stamp text-[10px] uppercase tracking-wider bg-accent text-paper-elevated cursor-pointer"
                                      : "px-2 py-0.5 font-stamp text-[10px] uppercase tracking-wider border border-rule text-ink-muted hover:text-ink cursor-pointer"
                                  }
                                >
                                  {tag}
                                </button>
                              ))}
                            </div>
                            <div className="flex gap-2">
                              <input
                                type="text"
                                value={pinText}
                                onChange={(e) => setPinText(e.target.value)}
                                placeholder={`Add coaching direction for ${formatTime(turn.startSec)}…`}
                                autoFocus
                                className="flex-1 border border-rule-strong bg-paper px-2.5 py-1.5 text-xs text-ink focus:border-accent focus:outline-none"
                              />
                              <Button
                                type="button"
                                size="sm"
                                variant="primary"
                                onClick={() => handleSavePin(turn.index, turn.startSec)}
                              >
                                Save Pin
                              </Button>
                            </div>
                          </div>
                        )}
                      </li>
                    );
                  })}
                  </ol>
                </div>
              ) : (
                <div className="space-y-4 text-sm">
                  {NOTE_SECTIONS.map(({ key, title }) => {
                    const isCited = selectedItem?.noteField === key;
                    const existingFb = noteFeedback[key];
                    const isEditing = editingNoteSection === key;

                    return (
                      <div
                        key={key}
                        className={
                          isCited
                            ? "border-l-2 border-accent bg-accent-tint/70 p-4 space-y-2.5"
                            : "border border-rule bg-paper-elevated p-4 space-y-2.5"
                        }
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <p className="type-label text-ink-muted">{title}</p>
                            {isCited && <Badge variant="verified">VERIFIED IN NOTE</Badge>}
                          </div>
                          {!released && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingNoteSection(isEditing ? null : key);
                                setNoteTag(existingFb?.tag ?? NOTE_TAGS[0]);
                                setNoteCommentText(existingFb?.comment ?? "");
                              }}
                              className="font-stamp text-[10px] uppercase tracking-wider text-accent hover:underline cursor-pointer"
                            >
                              {isEditing
                                ? "Cancel"
                                : existingFb
                                  ? "Edit Note Feedback"
                                  : "+ Add Note Feedback"}
                            </button>
                          )}
                        </div>

                        {key === "differential" ? (
                          <ol className="list-decimal list-inside space-y-1 text-ink">
                            {encounter.note.differential.map((d, i) => (
                              <li key={i}>{d}</li>
                            ))}
                          </ol>
                        ) : key === "tests" ? (
                          <p className="text-ink">
                            {encounter.note.tests.length > 0
                              ? encounter.note.tests.join(" · ")
                              : "—"}
                          </p>
                        ) : (
                          <p className={key === "uncertainty" ? "text-ink italic" : "text-ink leading-relaxed"}>
                            {encounter.note[key] || "—"}
                          </p>
                        )}

                        {existingFb && !isEditing && (
                          <div className="border-l-2 border-accent bg-paper px-3 py-2 text-xs flex items-baseline justify-between gap-2">
                            <div>
                              <span className="font-stamp text-[10px] uppercase tracking-wider text-accent mr-2">
                                FACULTY NOTE · {existingFb.tag}
                              </span>
                              <span className="text-ink">{existingFb.comment}</span>
                            </div>
                            {!released && (
                              <button
                                type="button"
                                onClick={() =>
                                  setNoteFeedback((prev) => {
                                    const copy = { ...prev };
                                    delete copy[key];
                                    return copy;
                                  })
                                }
                                className="font-stamp text-[10px] text-ink-muted hover:text-highlight cursor-pointer"
                              >
                                Remove
                              </button>
                            )}
                          </div>
                        )}

                        {isEditing && !released && (
                          <div className="border border-ink bg-paper p-3 space-y-2.5">
                            <div className="flex flex-wrap gap-1.5">
                              {NOTE_TAGS.map((t) => (
                                <button
                                  key={t}
                                  type="button"
                                  onClick={() => setNoteTag(t)}
                                  className={
                                    noteTag === t
                                      ? "px-2 py-0.5 font-stamp text-[10px] uppercase tracking-wider bg-accent text-paper-elevated cursor-pointer"
                                      : "px-2 py-0.5 font-stamp text-[10px] uppercase tracking-wider border border-rule text-ink-muted hover:text-ink cursor-pointer"
                                  }
                                >
                                  {t}
                                </button>
                              ))}
                            </div>
                            <div className="flex gap-2">
                              <input
                                type="text"
                                value={noteCommentText}
                                onChange={(e) => setNoteCommentText(e.target.value)}
                                placeholder={`Add faculty feedback on ${title.toLowerCase()}…`}
                                autoFocus
                                className="flex-1 border border-rule-strong bg-paper-elevated px-2.5 py-1.5 text-xs text-ink focus:border-accent focus:outline-none"
                              />
                              <Button
                                type="button"
                                size="sm"
                                variant="primary"
                                onClick={() => handleSaveNoteComment(key)}
                              >
                                Save
                              </Button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              <AudioPlayer
                durationSec={timelineDurationSec}
                currentSec={Math.min(audioSec, timelineDurationSec)}
                playing={playing}
                audioSrc={audioSrc}
                purged={audioPurged}
                onPurge={handlePurgeAudio}
                onTogglePlay={() => setPlaying((p) => !p)}
                onSeek={handleSeek}
              />
            </div>
          }
          right={
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="type-label text-ink-muted">AI Review &amp; Faculty Adjudication</span>
                <span className="font-stamp text-xs text-ink-muted">
                  {items.length - unresolvedFlags} / {items.length} REVIEWED
                </span>
              </div>

              <div className="space-y-2.5">
                {items.map((item) => {
                  const active = item.id === selectedId;
                  const status = rubricStatus(item.aiStatus, decisions[item.id]);
                  const variant =
                    status === "verified" ? "verified" : status === "missing" ? "override" : "triage";
                  const label =
                    status === "verified" ? "VERIFIED" : status === "missing" ? "MISSING" : "FLAGGED · DECIDE";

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
                      {(() => {
                        const links = getEvidenceLinks(decisions[item.id]);
                        if (links.length === 0) return null;
                        return (
                          <p className="font-stamp text-[10px] uppercase tracking-wider text-accent">
                            Faculty evidence ({links.length}) @{" "}
                            {links.map((l) => formatTime(l.timeSec)).join(", ")}
                          </p>
                        );
                      })()}
                    </button>
                  );
                })}
              </div>

              {/* Adjudication & Release Controls */}
              <div className="border-t border-rule pt-3 space-y-3">
                {!released && selectedItem && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <p className="font-stamp text-[10px] uppercase tracking-wider text-ink-muted">
                        Rate selected criterion
                      </p>
                      <Button
                        size="sm"
                        variant={aiFeedbackOpen || decisions[selectedItem.id]?.reason ? "secondary" : "ghost"}
                        onClick={() => setAiFeedbackOpen((o) => !o)}
                      >
                        {decisions[selectedItem.id]?.reason
                          ? `AI Feedback · ${decisions[selectedItem.id]?.reason}`
                          : "AI Feedback"}
                      </Button>
                    </div>
                    <div className="flex items-center gap-2">
                      {(["missing", "verified", "flagged"] as const).map((s) => {
                        const current = rubricStatus(selectedItem.aiStatus, decisions[selectedItem.id]);
                        return (
                          <Button
                            key={s}
                            size="sm"
                            variant={current === s ? "primary" : "secondary"}
                            className="flex-1 capitalize"
                            onClick={() => handleSetStatus(selectedItem.id, s)}
                          >
                            {s}
                          </Button>
                        );
                      })}
                    </div>

                    {aiFeedbackOpen && (
                      <div className="border border-rule bg-paper-recessed/60 p-3 space-y-2">
                        <p className="text-[11px] text-ink-muted">
                          Used to measure AI-reviewer agreement and improve automated grading.
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {OVERRIDE_REASONS.map((r) => (
                            <Button
                              key={r}
                              size="sm"
                              variant={
                                decisions[selectedItem.id]?.reason === r ? "primary" : "secondary"
                              }
                              onClick={() => handleSetAiReason(selectedItem.id, r)}
                            >
                              {r}
                            </Button>
                          ))}
                        </div>
                        <div className="space-y-1.5 pt-1.5 border-t border-rule">
                          {(() => {
                            const links = getEvidenceLinks(decisions[selectedItem.id]);
                            return (
                              <>
                                {links.length > 0 && (
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span className="font-stamp text-[10px] uppercase tracking-wider text-ink-muted">
                                      Linked:
                                    </span>
                                    {links.map((lk) => (
                                      <span
                                        key={lk.turnIndex}
                                        className="inline-flex items-center gap-1 border border-accent/40 bg-accent-tint px-2 py-0.5 font-stamp text-[10px] text-accent"
                                      >
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setLeftTab("transcript");
                                            setAudioSec(Math.min(lk.timeSec, timelineDurationSec));
                                          }}
                                          className="hover:underline cursor-pointer"
                                        >
                                          {formatTime(lk.timeSec)}
                                        </button>
                                        <button
                                          type="button"
                                          aria-label={`Remove evidence at ${formatTime(lk.timeSec)}`}
                                          onClick={() =>
                                            handleRemoveEvidence(selectedItem.id, lk.turnIndex)
                                          }
                                          className="text-ink-muted hover:text-highlight cursor-pointer"
                                        >
                                          ×
                                        </button>
                                      </span>
                                    ))}
                                  </div>
                                )}
                                <Button
                                  type="button"
                                  size="sm"
                                  variant={pickingEvidence ? "primary" : "secondary"}
                                  className="w-full"
                                  onClick={() => {
                                    setLeftTab("transcript");
                                    setPickingEvidence((p) => !p);
                                  }}
                                >
                                  {pickingEvidence
                                    ? "Done Tagging Evidence Lines"
                                    : links.length > 0
                                      ? "Add / Edit Evidence Lines in Transcript"
                                      : "Tag Evidence Lines in Transcript"}
                                </Button>
                              </>
                            );
                          })()}
                        </div>
                        <input
                          type="text"
                          value={decisions[selectedItem.id]?.note ?? ""}
                          onChange={(e) => handleSetAiNote(selectedItem.id, e.target.value)}
                          placeholder="Optional note on why you changed this..."
                          className="w-full h-8 border border-rule bg-paper-elevated px-2.5 text-xs text-ink placeholder:text-ink-muted focus:outline-none focus:border-accent"
                        />
                      </div>
                    )}
                  </div>
                )}

                {!released && (
                  <div className="border-t border-rule pt-3 space-y-1.5">
                    <label
                      htmlFor="ai-calibration-feedback"
                      className="block font-stamp text-[10px] uppercase tracking-wider text-ink-muted"
                    >
                      Optional: AI Grading Feedback
                    </label>
                    <p className="text-[11px] text-ink-muted">
                      Helps measure AI-reviewer agreement and improve automated grading.
                    </p>
                    <textarea
                      id="ai-calibration-feedback"
                      rows={2}
                      value={aiCalibrationFeedback}
                      onChange={(e) => setAiCalibrationFeedback(e.target.value)}
                      placeholder="Anything the AI missed or got right? (optional)"
                      className="w-full border border-rule bg-paper-elevated p-2 text-xs text-ink placeholder:text-ink-muted focus:outline-none focus:border-accent"
                    />
                  </div>
                )}

                <div className="border-t border-rule pt-3 space-y-2">
                  {unresolvedFlags > 0 && !released && (
                    <p className="text-xs font-stamp text-highlight">
                      Resolve {unresolvedFlags} flagged item(s) before releasing feedback.
                    </p>
                  )}
                  <Button
                    variant="primary"
                    size="lg"
                    className="w-full"
                    disabled={unresolvedFlags > 0 || released}
                    onClick={handleRelease}
                  >
                    {released
                      ? `Released by ${encounter.review?.reviewedBy ?? facultyId}`
                      : "Release Feedback to Student"}
                  </Button>
                  {released && (
                    <Button
                      variant="secondary"
                      size="sm"
                      className="w-full"
                      onClick={() => navigate("/faculty/queue")}
                    >
                      Return to Ungraded Queue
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

import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { ConversationProvider, useConversation } from "@elevenlabs/react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { VoiceTrace, type VoiceState } from "@/components/ui/voice-trace";
import { formatTime } from "@/components/ui/audio-player";
import { SupportModal } from "@/components/student/SupportModal";
import { generatePatientReply } from "@/data/studentCases";
import { getAllStudentCases } from "@/data/caseStore";
import {
  applyAiGradeToEncounter,
  getEncounterById,
  submitStudentEncounter,
} from "@/data/encounterStore";
import { api } from "@/lib/api";

type Stage = "door" | "interview" | "note" | "submitted";

interface TranscriptTurn {
  speaker: "PATIENT" | "STUDENT";
  timeSec: number;
  time: string;
  text: string;
}

const STEPS: Array<{ id: Stage; num: string; label: string }> = [
  { id: "door", num: "01", label: "Door Sheet" },
  { id: "interview", num: "02", label: "Interview" },
  { id: "note", num: "03", label: "Reasoning Note" },
  { id: "submitted", num: "04", label: "Feedback" },
];

function StudentEncounterFlowInner() {
  const { caseId } = useParams<{ caseId: string }>();
  const location = useLocation();
  const navigate = useNavigate();

  const customConfig = (
    location.state as {
      customConfig?: {
        specialty: string;
        demeanor: string;
        focus: string;
        intakeNote?: string;
        preVisitResult?: string;
      };
    } | null
  )?.customConfig;

  const allCases = getAllStudentCases();
  const rawCase = allCases.find((c) => c.id === caseId) ?? allCases[0];
  const baseCase =
    customConfig?.intakeNote || customConfig?.preVisitResult
      ? {
          ...rawCase,
          chart: {
            intakeNote:
              customConfig.intakeNote ?? rawCase.chart?.intakeNote ?? "Arrived for evaluation.",
            medications: rawCase.chart?.medications ?? ["None documented"],
            allergies: rawCase.chart?.allergies ?? "NKDA",
            preVisitResults: customConfig.preVisitResult
              ? [
                  { label: "Custom Pre-Visit Result", value: customConfig.preVisitResult },
                  ...(rawCase.chart?.preVisitResults ?? []),
                ]
              : (rawCase.chart?.preVisitResults ?? []),
          },
        }
      : rawCase;

  const [stage, setStage] = useState<Stage>("door");
  const [supportOpen, setSupportOpen] = useState(false);
  const [doorSheetOpen, setDoorSheetOpen] = useState(false);
  const [patientMuted, setPatientMuted] = useState(false);

  // Stage 1: Single overall consent
  const [consentPractice, setConsentPractice] = useState(false);
  const [textOnlyMode, setTextOnlyMode] = useState(false);
  const [consentError, setConsentError] = useState("");

  // Stage 2: Interview state
  const [elapsedSec, setElapsedSec] = useState(0);
  const elapsedRef = useRef(0);
  const [voiceState, setVoiceState] = useState<VoiceState>("idle");
  const [voiceNotice, setVoiceNotice] = useState("");
  const [voiceConnecting, setVoiceConnecting] = useState(false);
  const [voiceSessionId, setVoiceSessionId] = useState<string | null>(null);
  const [micLevel, setMicLevel] = useState(0);
  const [audioDataUrl, setAudioDataUrl] = useState<string | undefined>(undefined);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const [draftInput, setDraftInput] = useState("");
  const [turns, setTurns] = useState<TranscriptTurn[]>([]);
  const [submittedEncounterId, setSubmittedEncounterId] = useState<string | null>(null);

  const conversation = useConversation({
    onConnect: () => {
      setVoiceConnecting(false);
      setVoiceNotice("");
      setVoiceState("listening");
    },
    onDisconnect: () => {
      setVoiceState("idle");
    },
    onMessage: (msg) => {
      const text = (msg.message || "").trim();
      if (!text) return;
      const speaker: "STUDENT" | "PATIENT" = msg.source === "user" ? "STUDENT" : "PATIENT";
      const sec = elapsedRef.current;
      setTurns((prev) => {
        // Avoid duplicating the static opening line if ElevenLabs sends the identical first_message
        if (prev.length === 1 && speaker === "PATIENT" && prev[0].text === text) {
          return prev;
        }
        return [...prev, { speaker, timeSec: sec, time: formatTime(sec), text }];
      });
    },
    onError: (err) => {
      setVoiceConnecting(false);
      setVoiceNotice(
        typeof err === "string"
          ? `Voice connection issue (${err}). You can continue in Text-Only Mode.`
          : "Voice connection interrupted. You can continue in Text-Only Mode.",
      );
      setVoiceState("idle");
    },
  });

  const conversationRef = useRef(conversation);
  conversationRef.current = conversation;

  // Sync VoiceTrace visual state & live mic input meter with ElevenLabs
  useEffect(() => {
    if (conversation.status !== "connected") {
      setMicLevel(0);
      return;
    }
    setVoiceState(conversation.isSpeaking ? "speaking" : "listening");
    const id = window.setInterval(() => {
      try {
        setMicLevel(Math.round((conversationRef.current.getInputVolume?.() ?? 0) * 100));
      } catch {
        setMicLevel(0);
      }
    }, 120);
    return () => window.clearInterval(id);
  }, [conversation.status, conversation.isSpeaking]);

  // Keep elapsedRef in sync for live onMessage timestamps
  useEffect(() => {
    elapsedRef.current = elapsedSec;
  }, [elapsedSec]);

  // End live ElevenLabs session ONLY on actual unmount (empty deps)
  useEffect(() => {
    return () => {
      if (conversationRef.current.status === "connected") {
        void conversationRef.current.endSession();
      }
    };
  }, []);

  // Stage 3: Post-encounter IDEA / SOAP reasoning note
  const [summary, setSummary] = useState("");
  const [differentials, setDifferentials] = useState<string[]>(["", ""]);
  const [workup, setWorkup] = useState("");
  const [uncertainty, setUncertainty] = useState("");
  const [noteError, setNoteError] = useState("");

  // Calm encounter timer (pauses automatically when SupportModal is open)
  useEffect(() => {
    if (stage !== "interview" || supportOpen) return;
    const id = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [stage, supportOpen]);

  const startEncounter = async (useTextOnly: boolean) => {
    if (!consentPractice) {
      setConsentError("Please confirm practice consent before entering the exam room.");
      return;
    }
    setConsentError("");
    setVoiceNotice("");
    setTextOnlyMode(useTextOnly);
    setStage("interview");

    if (useTextOnly) {
      setVoiceState("idle");
      return;
    }

    setVoiceConnecting(true);
    try {
      const preflightStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      // Start local MediaRecorder so faculty can play back the encounter audio
      try {
        audioChunksRef.current = [];
        const recorder = new MediaRecorder(preflightStream);
        recorder.ondataavailable = (ev) => {
          if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
        };
        recorder.onstop = () => {
          const blob = new Blob(audioChunksRef.current, { type: "audio/webm" });
          const reader = new FileReader();
          reader.onloadend = () => {
            if (typeof reader.result === "string") setAudioDataUrl(reader.result);
          };
          reader.readAsDataURL(blob);
          preflightStream.getTracks().forEach((t) => t.stop());
        };
        recorder.start(1000);
        mediaRecorderRef.current = recorder;
      } catch {
        preflightStream.getTracks().forEach((t) => t.stop());
      }
      const { session_id, signed_url } = await api.createVoiceSession(
        baseCase.id,
        {
          version: "v1",
          practice: consentPractice,
          research: false,
          licensing: false,
        },
        {
          case_id: baseCase.id,
          patient: {
            name: baseCase.patient.name,
            age: baseCase.patient.age,
            sex: baseCase.patient.sex.toLowerCase(),
            opening_line: baseCase.patient.openingLine,
            personality: customConfig?.demeanor ?? baseCase.patient.demeanor,
            voice_id:
              baseCase.patient.voiceId ??
              (baseCase.patient.sex.toLowerCase() === "female"
                ? "EXAVITQu4vr4xnSDxMaL"
                : "TX3LPaxmHKxFdv7VOQHJ"),
          },
          history: {
            volunteered: [],
            on_request:
              baseCase.spScript?.onRequest && baseCase.spScript.onRequest.length > 0
                ? [baseCase.chiefComplaint, ...baseCase.spScript.onRequest]
                : [baseCase.chiefComplaint, ...baseCase.sampleReplies.map((r) => r.reply)],
            never_volunteer: baseCase.spScript?.neverVolunteer ?? [],
            emotional_cues: baseCase.spScript?.emotionalCues ?? [],
            background: baseCase.spScript?.background ?? "",
            script_stages: baseCase.spScript?.scriptStages ?? [],
            sp_instructions: baseCase.spScript?.spInstructions ?? "",
          },
        },
      );
      setVoiceSessionId(session_id);
      if (!signed_url.startsWith("wss://")) {
        throw new Error("Voice backend is running in offline mode");
      }
      await conversation.startSession({
        signedUrl: signed_url,
        connectionType: "websocket",
      });
    } catch (err) {
      setVoiceConnecting(false);
      setVoiceState("idle");
      const detail = err instanceof Error ? err.message : "Unable to connect live voice";
      setVoiceNotice(`${detail}. You can continue seamlessly by typing below.`);
    }
  };

  const endLiveVoice = async () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    if (conversation.status === "connected") {
      try {
        await conversation.endSession();
      } catch {
        // ignore disconnect errors on teardown
      }
    }
  };

  const handleSendStudentTurn = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = draftInput.trim();
    if (!cleaned) return;
    const studentSec = Math.max(elapsedSec, turns.length * 18);
    setTurns((prev) => [
      ...prev,
      { speaker: "STUDENT", timeSec: studentSec, time: formatTime(studentSec), text: cleaned },
    ]);
    setDraftInput("");

    if (conversation.status === "connected") {
      setVoiceState("speaking");
      conversation.sendUserMessage(cleaned);
      return;
    }

    setVoiceState("speaking");
    window.setTimeout(() => {
      const reply = generatePatientReply(baseCase, cleaned);
      const patientSec = studentSec + 18;
      setTurns((prev) => [
        ...prev,
        { speaker: "PATIENT", timeSec: patientSec, time: formatTime(patientSec), text: reply },
      ]);
      setVoiceState(textOnlyMode ? "idle" : "listening");
    }, 450);
  };

  const isDifficultNews =
    baseCase.encounterType === "difficult_news" ||
    /difficult news|bad news|biopsy|prognosis/i.test(baseCase.title);

  const handleSubmitNote = (e: React.FormEvent) => {
    e.preventDefault();
    const validDiffs = differentials.map((d) => d.trim()).filter(Boolean);
    if (!summary.trim() || (!isDifficultNews && validDiffs.length === 0)) {
      setNoteError(
        isDifficultNews
          ? "Include a brief summary statement before submitting."
          : "Include a brief summary statement and at least one differential diagnosis.",
      );
      return;
    }
    setNoteError("");
    const studentId = sessionStorage.getItem("crs_student_id") || "STU-2041";
    const cohort = sessionStorage.getItem("crs_student_cohort") || "MS2-FALL";
    const notePayload = {
      problemRepresentation: summary.trim(),
      differential: validDiffs,
      tests: workup
        .split(/[,\n]/)
        .map((s) => s.trim())
        .filter(Boolean),
      uncertainty: uncertainty.trim(),
    };
    let savedId = `enc-${Date.now()}`;
    try {
      const saved = submitStudentEncounter({
        studentId,
        cohort,
        caseData: baseCase,
        turns: turns.map((t) => ({ speaker: t.speaker, timeSec: t.timeSec, text: t.text })),
        note: notePayload,
        audioDataUrl,
      });
      savedId = saved.id;
    } catch {
      try {
        const saved = submitStudentEncounter({
          studentId,
          cohort,
          caseData: baseCase,
          turns: turns.map((t) => ({ speaker: t.speaker, timeSec: t.timeSec, text: t.text })),
          note: notePayload,
        });
        savedId = saved.id;
      } catch (err) {
        setNoteError(
          err instanceof Error ? err.message : "Unable to save encounter locally. Please try again.",
        );
        return;
      }
    }
    // Also persist to backend DB & run live Claude pre-grading when backend session is active
    void api
      .submitStudentEncounter({
        case_id: baseCase.id,
        consent: {
          version: "v1",
          practice: consentPractice,
          research: false,
          licensing: false,
        },
        turns: turns.map((t, index) => ({
          index,
          speaker: t.speaker === "STUDENT" ? "student" : "patient",
          text: t.text,
          start_s: t.timeSec,
        })),
        note: {
          problem_representation: notePayload.problemRepresentation,
          differential: notePayload.differential,
          tests: notePayload.tests,
          uncertainty: notePayload.uncertainty,
        },
        voice_session_id: voiceSessionId,
      })
      .catch(() => {});
    // Run real Claude AI semantic grading on the submitted encounter and update local record
    const savedRecord = getEncounterById(savedId);
    if (savedRecord) {
      void api
        .gradeEncounter({
          case_title: savedRecord.caseTitle,
          student_id: savedRecord.studentId,
          transcript: savedRecord.transcript.map((t) => ({
            index: t.index,
            speaker: t.speaker,
            text: t.text,
            start_sec: t.startSec,
          })),
          note: {
            problem_representation: notePayload.problemRepresentation,
            differential: notePayload.differential,
            tests: notePayload.tests,
            uncertainty: notePayload.uncertainty,
          },
          items: savedRecord.items.map((i) => ({
            id: i.id,
            domain: i.domain,
            criterion: i.criterion,
            source: i.noteField ? "note" : "transcript",
          })),
        })
        .then((graded) => {
          applyAiGradeToEncounter(savedId, graded);
        })
        .catch(() => {});
    }
    setSubmittedEncounterId(savedId);
    setStage("submitted");
  };

  return (
    <div className="min-h-screen bg-paper text-ink flex flex-col">
      <SupportModal
        open={supportOpen}
        onResume={() => setSupportOpen(false)}
        onExit={() => navigate("/student/hub")}
      />

      {/* Persistent Calm Top Bar with 4-Step Progress */}
      <header className="border-b border-rule bg-paper sticky top-0 z-20">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-5 py-3.5 sm:px-8">
          <div className="flex items-baseline gap-3">
            <Link to="/student/hub" className="font-serif text-base font-medium text-ink">
              {baseCase.title}
            </Link>
            <span className="font-stamp text-[11px] text-ink-muted">
              {baseCase.patient.name}, {baseCase.patient.age}
              {baseCase.patient.sex[0]}
            </span>
          </div>

          <ol aria-label="Encounter progress" className="hidden md:flex items-center gap-5">
            {STEPS.map((step) => {
              const isCurrent = step.id === stage;
              return (
                <li
                  key={step.id}
                  className={
                    isCurrent
                      ? "font-stamp text-[11px] uppercase tracking-wider text-accent font-medium border-b border-accent pb-0.5"
                      : "font-stamp text-[11px] uppercase tracking-wider text-ink-muted"
                  }
                >
                  {step.num} {step.label}
                </li>
              );
            })}
          </ol>

          <Button variant="safety" size="sm" onClick={() => setSupportOpen(true)}>
            Pause / Support
          </Button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-5 py-10 sm:px-8">
        {/* STAGE 1 — CLINICAL DOOR SHEET */}
        {stage === "door" && (
          <div className="space-y-8 reveal reveal-1">
            <div className="flex flex-wrap items-end justify-between gap-4 border-b border-rule pb-6">
              <div className="space-y-1.5">
                <p className="type-label text-accent">Exam Room Door Sheet</p>
                <h1 className="type-display">{baseCase.patient.name}</h1>
                <p className="text-sm text-ink-muted">
                  {baseCase.patient.age}-year-old {baseCase.patient.sex.toLowerCase()} ·{" "}
                  {baseCase.setting}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="accent">{customConfig?.specialty ?? baseCase.specialty}</Badge>
                <Badge variant="draft">{baseCase.durationMin} MIN WINDOW</Badge>
              </div>
            </div>

            {/* Vitals Strip */}
            <dl className="grid grid-cols-2 sm:grid-cols-5 border border-rule bg-paper-elevated divide-y sm:divide-y-0 sm:divide-x divide-rule">
              {[
                ["BP", baseCase.vitals.bp],
                ["HR", baseCase.vitals.hr],
                ["RR", baseCase.vitals.rr],
                ["SpO₂", baseCase.vitals.spo2],
                ["TEMP", baseCase.vitals.temp],
              ].map(([k, v]) => (
                <div key={k} className="px-4 py-3">
                  <dt className="font-stamp text-[10px] uppercase tracking-wider text-ink-muted">
                    {k}
                  </dt>
                  <dd className="font-stamp text-sm font-medium text-ink mt-0.5">{v}</dd>
                </div>
              ))}
            </dl>

            {/* Tailored Pre-Visit EHR Chart (Intake, Meds/Allergies, Available Results) */}
            {baseCase.chart && (
              <div className="border border-rule bg-paper-elevated divide-y divide-rule">
                <div className="px-5 py-3 bg-paper-recessed/50 flex flex-wrap items-center justify-between gap-2">
                  <span className="type-label text-ink">Pre-Visit Clinical Chart</span>
                  <span className="font-stamp text-[11px] text-ink-muted">
                    ALLERGIES: <strong className="text-ink">{baseCase.chart.allergies}</strong>
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-rule">
                  <div className="p-5 space-y-3">
                    <div>
                      <p className="font-stamp text-[10px] uppercase tracking-wider text-ink-muted">
                        NURSE INTAKE NOTE
                      </p>
                      <p className="text-sm text-ink mt-1 leading-relaxed">
                        {baseCase.chart.intakeNote}
                      </p>
                    </div>
                    <div>
                      <p className="font-stamp text-[10px] uppercase tracking-wider text-ink-muted">
                        ACTIVE MEDICATIONS
                      </p>
                      <ul className="mt-1 space-y-0.5 text-sm text-ink">
                        {baseCase.chart.medications.map((med, i) => (
                          <li key={i}>· {med}</li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  <div className="p-5 space-y-2.5">
                    <p className="font-stamp text-[10px] uppercase tracking-wider text-accent">
                      AVAILABLE PRE-VISIT RESULTS &amp; PRIOR RECORDS
                    </p>
                    {baseCase.chart.preVisitResults.map((res, i) => (
                      <div key={i} className="border-l-2 border-accent/60 pl-3 py-0.5">
                        <p className="font-stamp text-[11px] text-ink-muted">{res.label}</p>
                        <p className="text-sm text-ink mt-0.5 leading-snug">{res.value}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Chief Complaint & Rubric Transparency Strip */}
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
              <div className="lg:col-span-5 space-y-4">
                <div>
                  <p className="type-label text-ink-muted">Chief Complaint</p>
                  <p className="font-serif text-xl text-ink mt-1.5 leading-snug">
                    {baseCase.chiefComplaint}
                  </p>
                </div>
                {customConfig && (
                  <div className="border-t border-rule pt-3 space-y-1 text-xs font-stamp text-ink-muted">
                    <p>DEMEANOR: {customConfig.demeanor.toUpperCase()}</p>
                    <p>FOCUS: {customConfig.focus.toUpperCase()}</p>
                  </div>
                )}
              </div>

              <div className="lg:col-span-7 border-t border-rule pt-5 lg:border-t-0 lg:border-l lg:pl-8 lg:pt-0 space-y-3">
                <p className="type-label text-ink-muted">
                  What you are practicing (shown upfront · formative only)
                </p>
                <ul className="space-y-2.5">
                  {baseCase.expectations.map((ex) => (
                    <li key={ex.domain} className="flex items-baseline gap-3 text-sm">
                      <span className="font-stamp text-[11px] uppercase tracking-wider text-accent w-28 shrink-0">
                        {ex.domain}
                      </span>
                      <span className="text-ink">{ex.text}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Single Overall Consent */}
            <div className="border border-rule bg-paper-elevated p-6 space-y-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="type-label text-ink">Consent</p>
                <span className="font-stamp text-[11px] text-ink-muted">
                  Faculty can purge audio at any time
                </span>
              </div>

              <div className="text-sm">
                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={consentPractice}
                    onChange={(e) => setConsentPractice(e.target.checked)}
                    className="mt-1 accent-accent"
                  />
                  <span>
                    <strong className="font-medium text-ink">
                      I consent to sharing my encounter data and audio for faculty review:
                    </strong>{" "}
                    <span className="text-ink-muted">
                      Your transcript, post-encounter note, and audio recording are saved for
                      faculty review and educational use, and can be purged at any time by faculty.
                    </span>
                  </span>
                </label>
              </div>

              {consentError && <p className="text-xs font-stamp text-highlight">{consentError}</p>}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-rule">
                <Link
                  to="/student/hub"
                  className="link-rule text-xs font-stamp uppercase tracking-wider text-ink-muted"
                >
                  Return to Hub
                </Link>
                <div className="flex flex-wrap items-center gap-3">
                  <Button variant="secondary" onClick={() => startEncounter(true)}>
                    Enter in Text-Only Mode
                  </Button>
                  <Button variant="primary" onClick={() => startEncounter(false)}>
                    Enter Exam Room (Voice)
                  </Button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* STAGE 2 — CALM INTERVIEW STAGE */}
        {stage === "interview" && (
          <div className="space-y-6 reveal reveal-1">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="type-label text-accent">
                  {textOnlyMode ? "Text-Only Interview Mode" : "Live Voice Interview"}
                </p>
                <h1 className="type-heading mt-0.5">
                  {baseCase.patient.name} · {baseCase.setting}
                </h1>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <Button
                  variant={doorSheetOpen ? "primary" : "secondary"}
                  size="sm"
                  onClick={() => setDoorSheetOpen((o) => !o)}
                >
                  {doorSheetOpen ? "Hide Chart" : "View Chart"}
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    const next = !textOnlyMode;
                    setTextOnlyMode(next);
                    setVoiceState(next ? "idle" : "listening");
                  }}
                >
                  {textOnlyMode ? "Switch to Voice" : "Switch to Text-Only"}
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    void endLiveVoice();
                    setStage("note");
                  }}
                >
                  Finish Interview &amp; Write Note
                </Button>
              </div>
            </div>

            {/* Minimal Side Panel: Door Sheet */}
            {doorSheetOpen && (
              <aside
                aria-label="Exam Room Door Sheet"
                className="fixed right-0 top-0 bottom-0 z-30 w-full max-w-sm border-l border-rule bg-paper-elevated shadow-xl overflow-y-auto p-5 space-y-5"
              >
                <div className="flex items-center justify-between border-b border-rule pb-3">
                  <div>
                    <p className="type-label text-accent">Door Sheet</p>
                    <p className="font-serif text-lg text-ink mt-0.5">{baseCase.patient.name}</p>
                    <p className="text-xs text-ink-muted">
                      {baseCase.patient.age}y {baseCase.patient.sex} · {baseCase.setting}
                    </p>
                  </div>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setDoorSheetOpen(false)}
                  >
                    Put Down
                  </Button>
                </div>

                <div>
                  <p className="font-stamp text-[10px] uppercase tracking-wider text-ink-muted">
                    Chief Complaint
                  </p>
                  <p className="font-serif text-base text-ink mt-1 leading-snug">
                    {baseCase.chiefComplaint}
                  </p>
                </div>

                <dl className="grid grid-cols-2 gap-2 border-t border-b border-rule py-3 text-xs">
                  {[
                    ["BP", baseCase.vitals.bp],
                    ["HR", baseCase.vitals.hr],
                    ["RR", baseCase.vitals.rr],
                    ["SpO₂", baseCase.vitals.spo2],
                    ["TEMP", baseCase.vitals.temp],
                  ].map(([k, v]) => (
                    <div key={k} className="flex items-baseline justify-between pr-2">
                      <dt className="font-stamp text-[10px] uppercase tracking-wider text-ink-muted">
                        {k}
                      </dt>
                      <dd className="font-stamp text-ink">{v}</dd>
                    </div>
                  ))}
                </dl>

                {baseCase.chart && (
                  <div className="space-y-3 text-xs">
                    <div>
                      <p className="font-stamp text-[10px] uppercase tracking-wider text-ink-muted">
                        Allergies
                      </p>
                      <p className="text-ink mt-0.5">{baseCase.chart.allergies}</p>
                    </div>
                    <div>
                      <p className="font-stamp text-[10px] uppercase tracking-wider text-ink-muted">
                        Intake Note
                      </p>
                      <p className="text-ink mt-0.5 leading-relaxed">{baseCase.chart.intakeNote}</p>
                    </div>
                    {baseCase.chart.medications.length > 0 && (
                      <div>
                        <p className="font-stamp text-[10px] uppercase tracking-wider text-ink-muted">
                          Active Medications
                        </p>
                        <ul className="mt-0.5 space-y-0.5 text-ink">
                          {baseCase.chart.medications.map((med, i) => (
                            <li key={i}>· {med}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}
              </aside>
            )}

            {voiceConnecting && (
              <p className="font-stamp text-xs text-accent">
                CONNECTING SECURE VOICE CHANNEL…
              </p>
            )}
            {voiceNotice && (
              <p className="border border-highlight/40 bg-highlight-tint px-3.5 py-2 text-xs font-stamp text-highlight">
                {voiceNotice}
              </p>
            )}

            {!textOnlyMode && (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <Badge
                      variant={
                        conversation.status === "connected"
                          ? "verified"
                          : voiceConnecting
                            ? "triage"
                            : "draft"
                      }
                    >
                      {conversation.status === "connected"
                        ? conversation.isSpeaking
                          ? "VOICE CONNECTED · PATIENT SPEAKING"
                          : "VOICE CONNECTED · MIC LIVE"
                        : voiceConnecting
                          ? "CONNECTING SECURE VOICE CHANNEL…"
                          : "VOICE STANDBY"}
                    </Badge>
                    {conversation.status === "connected" && (
                      <span className="font-stamp text-[11px] text-ink-muted">
                        MIC INPUT: {micLevel}%
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant={patientMuted ? "primary" : "secondary"}
                      size="sm"
                      onClick={() => {
                        const next = !patientMuted;
                        setPatientMuted(next);
                        if (conversation.status === "connected") {
                          conversation.setVolume({ volume: next ? 0 : 1 });
                        }
                      }}
                    >
                      {patientMuted ? "Unmute Patient" : "Mute Patient"}
                    </Button>
                    {conversation.status !== "connected" && !voiceConnecting && (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => void startEncounter(false)}
                      >
                        Reconnect Voice
                      </Button>
                    )}
                  </div>
                </div>
                <VoiceTrace
                  state={voiceState}
                  patientName={`${baseCase.patient.name}, ${baseCase.patient.age}${baseCase.patient.sex[0]}`}
                  elapsed={formatTime(elapsedSec)}
                />
              </div>
            )}

            {/* Live Caption / Dialogue Log */}
            <div className="border border-rule bg-paper-elevated">
              <div className="flex items-center justify-between border-b border-rule px-4 py-2.5 bg-paper-recessed/50">
                <span className="type-label text-ink-muted">Live captions &amp; transcript</span>
                <span className="font-stamp text-xs text-ink">
                  {formatTime(elapsedSec)} / {String(baseCase.durationMin).padStart(2, "0")}:00
                </span>
              </div>

              <ol className="divide-y divide-rule max-h-[340px] overflow-y-auto px-5 py-2">
                {turns.length === 0 ? (
                  <li className="py-6 text-sm text-ink-muted italic">
                    You are in the exam room. Greet the patient to begin the encounter.
                  </li>
                ) : (
                  turns.map((turn, idx) => (
                    <li key={idx} className="py-3 space-y-1">
                      <span
                        className={
                          turn.speaker === "STUDENT"
                            ? "font-stamp text-[11px] uppercase tracking-wider text-accent"
                            : "font-stamp text-[11px] uppercase tracking-wider text-ink-muted"
                        }
                      >
                        {turn.time} · {turn.speaker}
                      </span>
                      <p className="type-transcript text-ink">“{turn.text}”</p>
                    </li>
                  ))
                )}
              </ol>

              <form
                onSubmit={handleSendStudentTurn}
                className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 border-t border-rule p-3.5 bg-paper"
              >
                <input
                  type="text"
                  value={draftInput}
                  onChange={(e) => setDraftInput(e.target.value)}
                  placeholder={
                    textOnlyMode
                      ? "Type your question to the patient…"
                      : "Speak aloud, or type a question here anytime…"
                  }
                  className="flex-1 min-w-0 border border-rule-strong bg-paper-elevated px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
                />
                <Button type="submit" variant="primary" size="sm">
                  Send
                </Button>
              </form>
            </div>
          </div>
        )}

        {/* STAGE 3 — POST-ENCOUNTER REASONING NOTE */}
        {stage === "note" && (
          <form onSubmit={handleSubmitNote} className="space-y-7 reveal reveal-1">
            <div className="border-b border-rule pb-5 flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="type-label text-accent">Post-Encounter Clinical Note</p>
                <h1 className="type-heading mt-1">Synthesize your clinical reasoning</h1>
                <p className="text-sm text-ink-muted mt-1">
                  Concise, structured reasoning modeled on IDEA / SOAP documentation.
                </p>
              </div>
              <span className="font-stamp text-xs text-ink-muted">
                INTERVIEW DURATION: {formatTime(elapsedSec)} · {turns.length} TURNS
              </span>
            </div>

            <div className="space-y-5">
              <label className="block border border-rule bg-paper-elevated p-5 space-y-2">
                <span className="type-label text-ink">1. Summary Statement (Problem Representation)</span>
                <textarea
                  rows={3}
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  placeholder="One concise sentence capturing demographics, risk factors, tempo, and key syndrome…"
                  className="w-full border border-rule bg-paper px-3 py-2.5 text-sm text-ink focus:border-accent focus:outline-none"
                />
              </label>

              <div className="border border-rule bg-paper-elevated p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="type-label text-ink">
                    2. Prioritized Differential Diagnosis{" "}
                    {isDifficultNews && <span className="text-ink-muted">(Optional for difficult news)</span>}
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setDifferentials((d) => [...d, ""])}
                  >
                    + Add Diagnosis
                  </Button>
                </div>
                <div className="space-y-2">
                  {differentials.map((val, idx) => (
                    <div key={idx} className="flex items-center gap-2.5">
                      <span className="font-stamp text-xs text-ink-muted w-6">
                        {String(idx + 1).padStart(2, "0")}
                      </span>
                      <input
                        type="text"
                        value={val}
                        onChange={(e) =>
                          setDifferentials((prev) =>
                            prev.map((item, i) => (i === idx ? e.target.value : item)),
                          )
                        }
                        placeholder={
                          idx === 0
                            ? "Most likely / must-not-miss diagnosis with supporting finding"
                            : "Alternative diagnosis"
                        }
                        className="flex-1 border border-rule bg-paper px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                <label className="block border border-rule bg-paper-elevated p-5 space-y-2">
                  <span className="type-label text-ink">3. Initial Diagnostic Workup</span>
                  <textarea
                    rows={3}
                    value={workup}
                    onChange={(e) => setWorkup(e.target.value)}
                    placeholder="Immediate tests or next clinical steps (e.g., ECG, troponin, imaging)…"
                    className="w-full border border-rule bg-paper px-3 py-2.5 text-sm text-ink focus:border-accent focus:outline-none"
                  />
                </label>

                <label className="block border border-rule bg-paper-elevated p-5 space-y-2">
                  <span className="type-label text-ink">4. Uncertainty &amp; Self-Reflection</span>
                  <textarea
                    rows={3}
                    value={uncertainty}
                    onChange={(e) => setUncertainty(e.target.value)}
                    placeholder="What remained uncertain, or what question would you ask next time?"
                    className="w-full border border-rule bg-paper px-3 py-2.5 text-sm text-ink focus:border-accent focus:outline-none"
                  />
                </label>
              </div>
            </div>

            {noteError && <p className="text-xs font-stamp text-highlight">{noteError}</p>}

            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-rule pt-5">
              <Button type="button" variant="secondary" onClick={() => setStage("interview")}>
                Back to Transcript
              </Button>
              <Button type="submit" variant="primary" size="lg">
                Submit for Faculty Review
              </Button>
            </div>
          </form>
        )}

        {/* STAGE 4 — FACULTY-GATED SUBMISSION CONFIRMATION */}
        {stage === "submitted" && (
          <div className="max-w-2xl mx-auto border border-rule bg-paper-elevated p-8 space-y-6 reveal reveal-1">
            <div className="flex items-center justify-between gap-3">
              <Badge variant="verified">SUBMITTED · AWAITING FACULTY REVIEW</Badge>
              <span className="font-stamp text-xs text-ink-muted">FORMATIVE · UNGRADED</span>
            </div>

            <div className="space-y-2">
              <h1 className="type-heading">Your encounter has been recorded.</h1>
              <p className="text-sm leading-relaxed text-ink-muted">
                Every cited behavior is being verified verbatim against your transcript and note.
                Feedback remains private until your attending physician reviews and releases it.
              </p>
            </div>

            <dl className="grid grid-cols-2 gap-y-2 border-t border-b border-rule py-4 text-xs font-stamp">
              <dt className="text-ink-muted">ENCOUNTER ID</dt>
              <dd className="text-right text-ink">{submittedEncounterId ?? "—"}</dd>
              <dt className="text-ink-muted">STATION</dt>
              <dd className="text-right text-ink">{baseCase.title}</dd>
              <dt className="text-ink-muted">RECORDED TURNS</dt>
              <dd className="text-right text-ink">{turns.length}</dd>
              <dt className="text-ink-muted">INTERVIEW DURATION</dt>
              <dd className="text-right text-ink">{formatTime(elapsedSec)}</dd>
              <dt className="text-ink-muted">CONSENT</dt>
              <dd className="text-right text-ink">Faculty review &amp; audio</dd>
            </dl>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <Link to="/">
                <Button variant="ghost" size="sm">
                  Return to Home
                </Button>
              </Link>
              <Button variant="primary" onClick={() => navigate("/student/hub")}>
                Return to Student Hub
              </Button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export function StudentEncounterFlow() {
  return (
    <ConversationProvider>
      <StudentEncounterFlowInner />
    </ConversationProvider>
  );
}

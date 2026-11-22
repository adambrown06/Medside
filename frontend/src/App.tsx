import { useCallback, useEffect, useMemo, useState } from "react";
import { BrowserRouter, Link, Route, Routes, useNavigate } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SplitPane } from "@/components/ui/split-pane";
import { VoiceTrace, type VoiceState } from "@/components/ui/voice-trace";
import { AudioPlayer, formatTime } from "@/components/ui/audio-player";

type ReviewItemId = "c-open" | "q-onset" | "q-associated" | "c-empathy" | "q-radiation";

interface MockTurn {
  index: number;
  startSec: number;
  endSec: number;
  speaker: "STUDENT" | "PATIENT";
  text: string;
  linkedTo?: ReviewItemId;
}

const ENCOUNTER_DURATION = 270;

const MOCK_TRANSCRIPT: MockTurn[] = [
  {
    index: 0,
    startSec: 0,
    endSec: 22,
    speaker: "STUDENT",
    text: "Hi, I’m a student doctor. What brings you in today?",
    linkedTo: "c-open",
  },
  {
    index: 1,
    startSec: 23,
    endSec: 52,
    speaker: "PATIENT",
    text: "I’ve had this burning in my chest for two days. It’s probably just my heartburn acting up again.",
  },
  {
    index: 2,
    startSec: 53,
    endSec: 78,
    speaker: "STUDENT",
    text: "When did it start, and does anything bring it on or make it ease up?",
    linkedTo: "q-onset",
  },
  {
    index: 3,
    startSec: 79,
    endSec: 112,
    speaker: "PATIENT",
    text: "It comes on when I climb the stairs at home, then settles down after I sit for a few minutes.",
  },
  {
    index: 4,
    startSec: 113,
    endSec: 138,
    speaker: "STUDENT",
    text: "Any sweating or trouble breathing when that happens?",
    linkedTo: "q-associated",
  },
  {
    index: 5,
    startSec: 139,
    endSec: 168,
    speaker: "PATIENT",
    text: "Yes, I break out in a sweat and feel a little short of breath until I rest.",
  },
  {
    index: 6,
    startSec: 169,
    endSec: 196,
    speaker: "STUDENT",
    text: "Do you smoke, or does anyone in your family have heart problems?",
  },
  {
    index: 7,
    startSec: 197,
    endSec: 221,
    speaker: "PATIENT",
    text: "Pack a day for thirty years. My dad wasn’t much older than me when he had his heart attack.",
  },
  {
    index: 8,
    startSec: 222,
    endSec: 248,
    speaker: "STUDENT",
    text: "I’m sorry about your father. That must make this frightening.",
    linkedTo: "c-empathy",
  },
  {
    index: 9,
    startSec: 249,
    endSec: 270,
    speaker: "PATIENT",
    text: "Honestly, yes. I’ve been trying to tell myself it’s just reflux, but I’m worried.",
  },
];

interface RubricItem {
  id: ReviewItemId;
  domain: string;
  label: string;
  initialStatus: "verified" | "triage";
  stamp: string;
  seekSec: number;
}

const RUBRIC_ITEMS: RubricItem[] = [
  {
    id: "c-open",
    domain: "Communication",
    label: "Opens with an unhurried, open-ended prompt",
    initialStatus: "verified",
    stamp: "VERIFIED · 00:00",
    seekSec: 8,
  },
  {
    id: "q-onset",
    domain: "History taking",
    label: "Elicits exertional onset and relieving factors",
    initialStatus: "verified",
    stamp: "VERIFIED · 00:53",
    seekSec: 60,
  },
  {
    id: "q-associated",
    domain: "History taking",
    label: "Screens for diaphoresis and dyspnea",
    initialStatus: "verified",
    stamp: "VERIFIED · 01:53",
    seekSec: 120,
  },
  {
    id: "c-empathy",
    domain: "Empathy · NURSE",
    label: "Acknowledges emotional cue following family history",
    initialStatus: "verified",
    stamp: "VERIFIED · 03:42",
    seekSec: 225,
  },
  {
    id: "q-radiation",
    domain: "History taking",
    label: "Asks whether discomfort radiates to arm, jaw, or back",
    initialStatus: "triage",
    stamp: "NOT FOUND · REVIEW",
    seekSec: 175,
  },
];

const LIVE_CAPTIONS: Record<VoiceState, { speaker: string; text: string }> = {
  idle: {
    speaker: "STANDBY",
    text: "Press Start Encounter or begin speaking to initiate the standardized patient interview.",
  },
  listening: {
    speaker: "STUDENT",
    text: "“When did the discomfort start, and does anything bring it on?”",
  },
  speaking: {
    speaker: "ROBERT HALE · 58M",
    text: "“It comes on when I climb the stairs at home, then settles down after I rest.”",
  },
};

function LandingPage() {
  const [voiceState, setVoiceState] = useState<VoiceState>("listening");
  const [audioSec, setAudioSec] = useState(225);
  const [playing, setPlaying] = useState(false);
  const [selectedItem, setSelectedItem] = useState<ReviewItemId>("c-empathy");
  const [decisions, setDecisions] = useState<Partial<Record<ReviewItemId, "approved" | "overridden">>>({
    "c-open": "approved",
    "q-onset": "approved",
  });

  // Determine the currently active turn based on the audio scrub slider
  const activeTurnIndex = useMemo(() => {
    const idx = MOCK_TRANSCRIPT.findIndex(
      (t) => audioSec >= t.startSec && audioSec <= t.endSec,
    );
    return idx === -1 ? MOCK_TRANSCRIPT.length - 1 : idx;
  }, [audioSec]);

  // Show a focused 4-turn sliding window centered on the current playhead timestamp
  const visibleTurns = useMemo(() => {
    const start = Math.max(0, Math.min(activeTurnIndex - 1, MOCK_TRANSCRIPT.length - 4));
    return MOCK_TRANSCRIPT.slice(start, start + 4);
  }, [activeTurnIndex]);

  const activeTurn = MOCK_TRANSCRIPT[activeTurnIndex];

  const handleSeek = useCallback((sec: number) => {
    setAudioSec(sec);
    const turn = MOCK_TRANSCRIPT.find((t) => sec >= t.startSec && sec <= t.endSec);
    if (turn?.linkedTo) {
      setSelectedItem(turn.linkedTo);
    }
  }, []);

  const handleSelectItem = (item: RubricItem) => {
    setSelectedItem(item.id);
    setAudioSec(item.seekSec);
    setPlaying(false);
  };

  const setDecision = useCallback(
    (status: "approved" | "overridden") => {
      setDecisions((prev) => ({ ...prev, [selectedItem]: status }));
    },
    [selectedItem],
  );

  // Real keyboard shortcuts for faculty triage preview (A, O, J, K)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const key = e.key.toLowerCase();
      if (key === "a") setDecision("approved");
      if (key === "o") setDecision("overridden");
      if (key === "j" || key === "k") {
        const idx = RUBRIC_ITEMS.findIndex((i) => i.id === selectedItem);
        const nextIdx =
          key === "j"
            ? Math.min(RUBRIC_ITEMS.length - 1, idx + 1)
            : Math.max(0, idx - 1);
        const target = RUBRIC_ITEMS[nextIdx];
        setSelectedItem(target.id);
        setAudioSec(target.seekSec);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedItem, setDecision]);

  const reviewedCount = Object.keys(decisions).length;

  return (
    <div className="min-h-screen bg-paper text-ink">
      {/* Masthead */}
      <header className="border-b border-rule bg-paper sticky top-0 z-20">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-3.5 sm:px-8">
          <div className="flex items-baseline gap-3">
            <Link to="/" className="font-serif text-lg font-medium tracking-tight text-ink">
              Clinical Reasoning Simulator
            </Link>
            <span className="hidden sm:inline font-stamp text-[11px] uppercase tracking-[0.08em] text-ink-muted">
              Formative OSCE Assessment
            </span>
          </div>

          <nav aria-label="Portal sign in" className="flex items-center gap-3">
            <Link to="/student">
              <Button variant="secondary" size="sm">
                Student Sign In
              </Button>
            </Link>
            <Link to="/faculty">
              <Button variant="primary" size="sm">
                Faculty Sign In
              </Button>
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-5 py-12 sm:px-8 space-y-16">
        {/* Module 1 — Hero + Portal Entry + 3-Step Workflow Ledger */}
        <section className="reveal reveal-1 grid grid-cols-1 gap-10 lg:grid-cols-12 items-start">
          <div className="lg:col-span-7 space-y-5">
            <p className="type-label text-accent">Medical &amp; Health Professions Education</p>
            <h1 className="type-display">
              Clinical interviewing, verified word for word.
            </h1>
            <p className="max-w-xl text-base leading-relaxed text-ink-muted">
              Voice-based standardized patients paired with verbatim transcript verification and
              faculty-controlled feedback release.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link to="/student">
                <Button variant="primary" size="lg">
                  Enter Student Portal
                </Button>
              </Link>
              <Link to="/faculty">
                <Button variant="secondary" size="lg">
                  Enter Faculty Portal
                </Button>
              </Link>
            </div>
          </div>

          <ol className="lg:col-span-5 border-t border-rule lg:border-t-0 lg:border-l lg:pl-8 divide-y divide-rule">
            <li className="py-3.5 first:pt-0 flex items-baseline gap-4">
              <span className="font-serif text-2xl text-accent w-8 shrink-0">01</span>
              <div>
                <p className="text-sm font-medium text-ink">Spoken patient encounter</p>
                <p className="text-xs text-ink-muted mt-0.5">
                  Students interview an AI standardized patient and author a structured post-encounter note.
                </p>
              </div>
            </li>
            <li className="py-3.5 flex items-baseline gap-4">
              <span className="font-serif text-2xl text-accent w-8 shrink-0">02</span>
              <div>
                <p className="text-sm font-medium text-ink">Machine-verified evidence</p>
                <p className="text-xs text-ink-muted mt-0.5">
                  Every cited behavior is checked verbatim against the transcript. Unverified claims are flagged.
                </p>
              </div>
            </li>
            <li className="py-3.5 last:pb-0 flex items-baseline gap-4">
              <span className="font-serif text-2xl text-accent w-8 shrink-0">03</span>
              <div>
                <p className="text-sm font-medium text-ink">Faculty adjudication &amp; release</p>
                <p className="text-xs text-ink-muted mt-0.5">
                  Attending faculty review exceptions in minutes and control when formative feedback is released.
                </p>
              </div>
            </li>
          </ol>
        </section>

        {/* Module 2 — Interactive Encounter Verifier (Working Slider + Transcript + Rubric Rail) */}
        <section className="reveal reveal-2 space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="type-label text-ink-muted">Interactive Faculty Review</p>
              <h2 className="type-heading mt-1">Encounter transcript &amp; evidence rail</h2>
            </div>
            <span className="font-stamp text-xs text-ink-muted">
              CASE: CHEST DISCOMFORT (58M) · DRAG TIMELINE OR SELECT RUBRIC ITEM
            </span>
          </div>

          <SplitPane
            left={
              <div className="space-y-5">
                <div className="flex items-center justify-between border-b border-rule pb-2.5">
                  <span className="type-label text-ink-muted">
                    Synced transcript · {formatTime(audioSec)} / {formatTime(ENCOUNTER_DURATION)}
                  </span>
                  <span className="font-stamp text-[11px] text-ink">
                    ACTIVE TURN {String(activeTurn.index + 1).padStart(2, "0")} OF {MOCK_TRANSCRIPT.length}
                  </span>
                </div>

                <ol className="space-y-3 min-h-[290px]">
                  {visibleTurns.map((turn) => {
                    const isCurrentTime = turn.index === activeTurnIndex;
                    const isCited = turn.linkedTo === selectedItem;
                    return (
                      <li
                        key={turn.index}
                        onClick={() => handleSeek(turn.startSec)}
                        className={
                          isCited
                            ? "border-l-2 border-accent bg-accent-tint/80 pl-4 pr-3 py-2.5 cursor-pointer transition-colors"
                            : isCurrentTime
                              ? "border-l-2 border-ink bg-paper-recessed/70 pl-4 pr-3 py-2.5 cursor-pointer transition-colors"
                              : "border-l-2 border-transparent pl-4 pr-3 py-2 opacity-70 hover:opacity-100 cursor-pointer transition-opacity"
                        }
                      >
                        <div className="flex items-baseline justify-between gap-3 mb-1">
                          <span className="font-stamp text-[11px] tracking-wider text-ink-muted">
                            {formatTime(turn.startSec)} · {turn.speaker}
                          </span>
                          <div className="flex items-center gap-2">
                            {isCurrentTime && (
                              <span className="font-stamp text-[10px] uppercase tracking-wider text-ink">
                                NOW PLAYING
                              </span>
                            )}
                            {isCited && (
                              <Badge variant="verified">VERIFIED · {formatTime(turn.startSec)}</Badge>
                            )}
                          </div>
                        </div>
                        <p className="type-transcript text-ink">“{turn.text}”</p>
                      </li>
                    );
                  })}
                </ol>

                <AudioPlayer
                  durationSec={ENCOUNTER_DURATION}
                  currentSec={audioSec}
                  playing={playing}
                  onTogglePlay={() => setPlaying((p) => !p)}
                  onSeek={handleSeek}
                />
              </div>
            }
            right={
              <div className="space-y-3">
                <div className="flex items-center justify-between pb-1">
                  <span className="type-label text-ink-muted">Rubric criteria</span>
                  <span className="font-stamp text-[11px] text-ink-muted">
                    {reviewedCount} / {RUBRIC_ITEMS.length} REVIEWED
                  </span>
                </div>

                <div className="space-y-2">
                  {RUBRIC_ITEMS.map((item) => {
                    const active = selectedItem === item.id;
                    const decision = decisions[item.id];
                    const badgeVariant =
                      decision === "overridden"
                        ? "override"
                        : decision === "approved"
                          ? "verified"
                          : item.initialStatus;
                    const badgeText =
                      decision === "overridden"
                        ? "FACULTY OVERRIDE"
                        : decision === "approved"
                          ? "APPROVED"
                          : item.stamp;

                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleSelectItem(item)}
                        className={
                          active
                            ? "w-full text-left border border-ink bg-paper-elevated p-3.5 space-y-1.5 cursor-pointer transition-colors"
                            : "w-full text-left border border-rule bg-transparent hover:border-rule-strong p-3.5 space-y-1.5 cursor-pointer transition-colors"
                        }
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-stamp text-[11px] uppercase tracking-wider text-ink-muted">
                            {item.domain}
                          </span>
                          <Badge variant={badgeVariant}>{badgeText}</Badge>
                        </div>
                        <p className="font-serif text-[15px] leading-snug text-ink">{item.label}</p>
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-rule">
                  <span className="font-stamp text-[11px] text-ink-muted">
                    KEYS: J/K NAV · A APPROVE · O OVERRIDE
                  </span>
                  <div className="flex items-center gap-2">
                    <Button size="sm" variant="secondary" onClick={() => setDecision("overridden")}>
                      Override (O)
                    </Button>
                    <Button size="sm" variant="primary" onClick={() => setDecision("approved")}>
                      Approve (A)
                    </Button>
                  </div>
                </div>
              </div>
            }
          />
        </section>

        {/* Module 3 — Student Voice Stage Preview */}
        <section className="reveal reveal-3 space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="type-label text-ink-muted">Student Interview Environment</p>
              <h2 className="type-heading mt-1">Distraction-free voice &amp; caption monitor</h2>
            </div>
            <div className="flex items-center gap-1.5" role="group" aria-label="Voice monitor state">
              {(["idle", "listening", "speaking"] as VoiceState[]).map((s) => (
                <Button
                  key={s}
                  size="sm"
                  variant={voiceState === s ? "primary" : "secondary"}
                  onClick={() => setVoiceState(s)}
                >
                  {s}
                </Button>
              ))}
            </div>
          </div>

          <VoiceTrace
            state={voiceState}
            patientName="Robert Hale, 58M — Exam Room A"
            elapsed={formatTime(audioSec)}
          />

          <div className="border border-rule bg-paper-elevated px-4 py-3 flex flex-wrap items-baseline justify-between gap-3">
            <div className="space-y-0.5">
              <span className="font-stamp text-[11px] uppercase tracking-wider text-ink-muted">
                LIVE CAPTION · {LIVE_CAPTIONS[voiceState].speaker}
              </span>
              <p className="type-transcript text-ink">{LIVE_CAPTIONS[voiceState].text}</p>
            </div>
            <span className="font-stamp text-[11px] text-ink-muted">
              TEXT-ONLY ACCESSIBILITY SUPPORTED
            </span>
          </div>
        </section>

        {/* Module 4 — Institutional Standards Strip */}
        <section className="reveal reveal-4 grid grid-cols-1 gap-6 md:grid-cols-3 border-t border-rule pt-8 pb-4">
          <div className="space-y-1.5">
            <p className="type-label text-accent">Evidence Integrity</p>
            <p className="font-serif text-lg text-ink">Zero fabricated citations</p>
            <p className="text-sm text-ink-muted leading-relaxed">
              Deterministic verification confirms every quoted behavior appears verbatim in the
              student’s encounter before faculty review.
            </p>
          </div>
          <div className="space-y-1.5">
            <p className="type-label text-accent">Curriculum Alignment</p>
            <p className="font-serif text-lg text-ink">Mapped to taught competencies</p>
            <p className="text-sm text-ink-muted leading-relaxed">
              Supports institutional rubrics including SEGUE, NURSE, and IDEA—assessing only
              observable wording and clinical reasoning, never vocal tone.
            </p>
          </div>
          <div className="space-y-1.5">
            <p className="type-label text-accent">Governance &amp; Privacy</p>
            <p className="font-serif text-lg text-ink">Faculty release &amp; opt-in consent</p>
            <p className="text-sm text-ink-muted leading-relaxed">
              Formative feedback stays gated until faculty sign off, with explicit student consent
              choices and purgeable audio controls.
            </p>
          </div>
        </section>

        <footer className="flex flex-wrap items-baseline justify-between gap-4 border-t border-rule pt-6 pb-8 text-xs font-stamp text-ink-muted">
          <span>CLINICAL REASONING SIMULATOR</span>
          <span>FORMATIVE CLINICAL ASSESSMENT PLATFORM</span>
        </footer>
      </main>
    </div>
  );
}

function StudentLogin() {
  const [encounterId, setEncounterId] = useState("");
  const [accessCode, setAccessCode] = useState("");
  const [error, setError] = useState("");
  const navigate = useNavigate();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!encounterId.trim() || !accessCode.trim()) {
      setError("Enter both your encounter ID and student access code.");
      return;
    }
    setError("");
    navigate(`/student/${encodeURIComponent(encounterId.trim())}`, {
      state: { accessCode: accessCode.trim() },
    });
  };

  return (
    <div className="min-h-screen bg-paper flex flex-col">
      <header className="border-b border-rule px-6 py-4 flex items-center justify-between">
        <Link to="/" className="font-serif text-lg font-medium text-ink">
          Clinical Reasoning Simulator
        </Link>
        <Link to="/faculty" className="link-rule text-xs font-stamp uppercase tracking-wider text-ink-muted">
          Faculty Portal
        </Link>
      </header>

      <main className="flex-1 flex items-center justify-center px-5 py-12">
        <form
          onSubmit={handleSubmit}
          className="w-full max-w-md border border-rule bg-paper-elevated p-8 space-y-6"
        >
          <div className="space-y-1.5">
            <p className="type-label text-accent">Student Portal</p>
            <h1 className="type-heading">Sign in to your encounter</h1>
            <p className="text-sm text-ink-muted">
              Use the encounter ID and one-time access code provided by your course coordinator.
            </p>
          </div>

          <div className="space-y-4">
            <label className="block space-y-1.5">
              <span className="font-stamp text-xs uppercase tracking-wider text-ink-muted">
                Encounter ID
              </span>
              <input
                type="text"
                value={encounterId}
                onChange={(e) => setEncounterId(e.target.value)}
                placeholder="e.g. enc_9f4a2b..."
                className="w-full border border-rule-strong bg-paper px-3 py-2 text-sm font-stamp text-ink focus:border-accent focus:outline-none"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="font-stamp text-xs uppercase tracking-wider text-ink-muted">
                Student Access Code
              </span>
              <input
                type="password"
                value={accessCode}
                onChange={(e) => setAccessCode(e.target.value)}
                placeholder="Enter access code"
                className="w-full border border-rule-strong bg-paper px-3 py-2 text-sm font-stamp text-ink focus:border-accent focus:outline-none"
              />
            </label>
          </div>

          {error && <p className="text-xs font-stamp text-highlight">{error}</p>}

          <div className="flex items-center justify-between pt-2">
            <Link to="/" className="link-rule text-xs font-stamp uppercase tracking-wider text-ink-muted">
              Back
            </Link>
            <Button type="submit" variant="primary">
              Continue to Door Sheet
            </Button>
          </div>
        </form>
      </main>
    </div>
  );
}

function FacultyLogin() {
  const [facultyCode, setFacultyCode] = useState("");
  const [error, setError] = useState("");
  const navigate = useNavigate();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!facultyCode.trim()) {
      setError("Enter your institutional faculty access code.");
      return;
    }
    setError("");
    navigate("/faculty/queue", { state: { facultyCode: facultyCode.trim() } });
  };

  return (
    <div className="min-h-screen bg-paper flex flex-col">
      <header className="border-b border-rule px-6 py-4 flex items-center justify-between">
        <Link to="/" className="font-serif text-lg font-medium text-ink">
          Clinical Reasoning Simulator
        </Link>
        <Link to="/student" className="link-rule text-xs font-stamp uppercase tracking-wider text-ink-muted">
          Student Portal
        </Link>
      </header>

      <main className="flex-1 flex items-center justify-center px-5 py-12">
        <form
          onSubmit={handleSubmit}
          className="w-full max-w-md border border-rule bg-paper-elevated p-8 space-y-6"
        >
          <div className="space-y-1.5">
            <p className="type-label text-accent">Faculty Portal</p>
            <h1 className="type-heading">Attending &amp; Evaluator Sign In</h1>
            <p className="text-sm text-ink-muted">
              Access your encounter triage queue, verbatim evidence verifier, and feedback release controls.
            </p>
          </div>

          <label className="block space-y-1.5">
            <span className="font-stamp text-xs uppercase tracking-wider text-ink-muted">
              Faculty Access Code
            </span>
            <input
              type="password"
              value={facultyCode}
              onChange={(e) => setFacultyCode(e.target.value)}
              placeholder="Enter institutional code"
              className="w-full border border-rule-strong bg-paper px-3 py-2 text-sm font-stamp text-ink focus:border-accent focus:outline-none"
            />
          </label>

          {error && <p className="text-xs font-stamp text-highlight">{error}</p>}

          <div className="flex items-center justify-between pt-2">
            <Link to="/" className="link-rule text-xs font-stamp uppercase tracking-wider text-ink-muted">
              Back
            </Link>
            <Button type="submit" variant="primary">
              Open Review Queue
            </Button>
          </div>
        </form>
      </main>
    </div>
  );
}

function WorkspaceStub({ title, backTo }: { title: string; backTo: string }) {
  return (
    <div className="min-h-screen bg-paper flex items-center justify-center px-5">
      <div className="max-w-md w-full border border-rule bg-paper-elevated p-8 space-y-4">
        <p className="type-label text-accent">Authenticated Session</p>
        <h1 className="type-heading">{title}</h1>
        <p className="text-sm text-ink-muted">
          Ready to connect live encounter workflow screens next.
        </p>
        <div className="pt-2">
          <Link to={backTo}>
            <Button variant="secondary" size="sm">
              Return to Sign In
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/student" element={<StudentLogin />} />
        <Route
          path="/student/:encounterId"
          element={<WorkspaceStub title="Student Encounter Door Sheet" backTo="/student" />}
        />
        <Route path="/faculty" element={<FacultyLogin />} />
        <Route
          path="/faculty/queue"
          element={<WorkspaceStub title="Faculty Triage Queue" backTo="/faculty" />}
        />
      </Routes>
    </BrowserRouter>
  );
}

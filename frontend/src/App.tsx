import { useState } from "react";
import { BrowserRouter, Link, Route, Routes } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SplitPane } from "@/components/ui/split-pane";
import { VoiceTrace, type VoiceState } from "@/components/ui/voice-trace";
import { AudioPlayer } from "@/components/ui/audio-player";

type ReviewItemId = "c-empathy" | "q-radiation" | "r-differential";

const TRANSCRIPT_EXCERPT = [
  {
    index: 6,
    time: "03:24",
    speaker: "STUDENT",
    text: "Do you smoke, or does anyone in your family have heart problems?",
    linkedTo: null as ReviewItemId | null,
  },
  {
    index: 7,
    time: "03:36",
    speaker: "PATIENT",
    text: "Pack a day for thirty years. My dad wasn’t much older than me when it happened.",
    linkedTo: null as ReviewItemId | null,
  },
  {
    index: 8,
    time: "03:42",
    speaker: "STUDENT",
    text: "I’m sorry about your father. That must make this frightening.",
    linkedTo: "c-empathy" as ReviewItemId,
  },
];

const RUBRIC_ITEMS: Array<{
  id: ReviewItemId;
  domain: string;
  label: string;
  status: "verified" | "triage" | "override";
  stamp: string;
  rationale: string;
  seekSec: number;
}> = [
  {
    id: "c-empathy",
    domain: "Communication · NURSE",
    label: "Acknowledges emotional cue after family history disclosure",
    status: "verified",
    stamp: "VERIFIED · 03:42",
    rationale: "Exact student turn matched verbatim immediately following scripted cue.",
    seekSec: 222,
  },
  {
    id: "q-radiation",
    domain: "Line of questioning",
    label: "Asks whether chest discomfort radiates to arm, jaw, or back",
    status: "triage",
    stamp: "NOT FOUND · CHECK",
    rationale: "No radiation question detected in transcript; student noted omission in reflection.",
    seekSec: 185,
  },
  {
    id: "r-differential",
    domain: "Clinical reasoning · Note",
    label: "Lists acute coronary syndrome first with supporting exertional facts",
    status: "override",
    stamp: "FACULTY OVERRIDE",
    rationale: "Attending confirmed prioritization despite abbreviated note phrasing.",
    seekSec: 260,
  },
];

function MonographWorkbench() {
  const [voiceState, setVoiceState] = useState<VoiceState>("listening");
  const [selectedItem, setSelectedItem] = useState<ReviewItemId>("c-empathy");
  const [audioSec, setAudioSec] = useState(222);

  const handleSelectItem = (id: ReviewItemId, seekSec: number) => {
    setSelectedItem(id);
    setAudioSec(seekSec);
  };

  return (
    <div className="min-h-screen bg-paper text-ink">
      {/* Masthead */}
      <header className="border-b border-rule bg-paper">
        <div className="mx-auto flex max-w-6xl flex-wrap items-baseline justify-between gap-4 px-5 py-4 sm:px-8">
          <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
            <Link to="/" className="font-serif text-lg font-medium tracking-tight text-ink">
              Clinical Reasoning Simulator
            </Link>
            <span className="font-stamp text-[11px] uppercase tracking-[0.08em] text-ink-muted">
              Formative practice · Local demo · Unapproved draft content
            </span>
          </div>

          <nav aria-label="Primary workspaces" className="flex items-center gap-5 text-sm">
            <Link to="/student" className="link-rule text-ink-muted hover:text-ink">
              Student encounter
            </Link>
            <Link to="/faculty" className="link-rule text-ink-muted hover:text-ink">
              Faculty review
            </Link>
            <Button variant="safety" size="sm">
              Pause / Support
            </Button>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-5 py-10 sm:px-8 space-y-14">
        {/* Section 01 — Asymmetric Editorial Lead */}
        <section className="reveal reveal-1 grid grid-cols-1 gap-8 lg:grid-cols-12 items-end">
          <div className="lg:col-span-8 space-y-4">
            <p className="type-label text-accent">Case 01 · Chest discomfort · Draft</p>
            <h1 className="type-display">
              Spoken history-taking, verified verbatim before a faculty member spends three minutes reviewing it.
            </h1>
            <p className="max-w-2xl text-base leading-relaxed text-ink-muted">
              AI proposes candidate quotes. Deterministic code checks that every word exists in the
              student’s transcript or post-encounter note. Nothing reaches the student until faculty
              release it.
            </p>
          </div>

          {/* Oversized monograph metadata block breaking rhythm */}
          <div className="lg:col-span-4 border-t border-rule pt-4 lg:border-t-0 lg:border-l lg:pl-6 lg:pt-0 space-y-3">
            <div className="flex items-baseline justify-between">
              <span className="font-serif text-5xl leading-none text-ink">01</span>
              <Badge variant="draft">NOT SCORED · DRAFT</Badge>
            </div>
            <dl className="grid grid-cols-2 gap-y-2 text-xs font-stamp pt-2 border-t border-rule">
              <dt className="text-ink-muted">PATIENT</dt>
              <dd className="text-right text-ink">Robert Hale, 58M</dd>
              <dt className="text-ink-muted">SCORING KEY</dt>
              <dd className="text-right text-accent">ISOLATED</dd>
              <dt className="text-ink-muted">HUMAN SESSIONS</dt>
              <dd className="text-right text-ink">LOCKED OFF</dd>
            </dl>
          </div>
        </section>

        {/* Section 02 — Clinical Acoustic Strip (replaces floating orb) */}
        <section className="reveal reveal-2 space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="type-label text-ink-muted">02 / Live interview channel</p>
              <h2 className="type-heading mt-1">Acoustic monitor strip</h2>
            </div>
            <div className="flex items-center gap-1.5" role="group" aria-label="Simulate voice state">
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

          <VoiceTrace state={voiceState} patientName="Robert Hale, 58M — Exam Room A" elapsed="03:42" />
        </section>

        {/* Section 03 — Marginalia Evidence Rail (Asymmetric 7/5 SplitPane) */}
        <section className="reveal reveal-3 space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-4">
            <div>
              <p className="type-label text-ink-muted">03 / Glass-box verification</p>
              <h2 className="type-heading mt-1">Click a rubric item to bracket its exact quote</h2>
            </div>
            <span className="font-stamp text-xs text-ink-muted">
              11 ITEMS · 0 FLAGGED · CLAUDE-HAIKU-5-5
            </span>
          </div>

          <SplitPane
            left={
              <div className="space-y-6">
                <div className="flex items-center justify-between">
                  <span className="type-label text-ink-muted">Encounter transcript excerpt</span>
                  <span className="font-stamp text-[11px] text-ink-muted">TURNS 06–08</span>
                </div>

                <ol className="space-y-4">
                  {TRANSCRIPT_EXCERPT.map((turn) => {
                    const isBracketed = turn.linkedTo !== null && turn.linkedTo === selectedItem;
                    return (
                      <li
                        key={turn.index}
                        className={
                          isBracketed
                            ? "border-l-2 border-accent bg-accent-tint/70 pl-4 pr-3 py-2.5 transition-colors duration-150"
                            : "border-l-2 border-transparent pl-4 pr-3 py-1 transition-colors duration-150"
                        }
                      >
                        <div className="flex items-baseline justify-between gap-3 mb-1">
                          <span className="font-stamp text-[11px] tracking-wider text-ink-muted">
                            {turn.time} · {turn.speaker}
                          </span>
                          {isBracketed && <Badge variant="verified">VERIFIED · {turn.time}</Badge>}
                        </div>
                        <p className="type-transcript text-ink">“{turn.text}”</p>
                      </li>
                    );
                  })}
                </ol>

                <AudioPlayer
                  durationSec={312}
                  currentSec={audioSec}
                  onSeek={setAudioSec}
                />
              </div>
            }
            right={
              <div className="space-y-3">
                <div className="flex items-center justify-between pb-1">
                  <span className="type-label text-ink-muted">Rubric adjudication rail</span>
                  <span className="font-stamp text-[11px] text-ink-muted">KEYS: A / O / J / K</span>
                </div>

                {RUBRIC_ITEMS.map((item) => {
                  const active = selectedItem === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelectItem(item.id, item.seekSec)}
                      className={
                        active
                          ? "w-full text-left border border-ink bg-paper-elevated p-4 space-y-2 cursor-pointer transition-colors"
                          : "w-full text-left border border-rule bg-transparent hover:border-rule-strong p-4 space-y-2 cursor-pointer transition-colors"
                      }
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-stamp text-[11px] uppercase tracking-wider text-ink-muted">
                          {item.domain}
                        </span>
                        <Badge variant={item.status}>{item.stamp}</Badge>
                      </div>
                      <p className="font-serif text-base leading-snug text-ink">{item.label}</p>
                      <p className="text-xs leading-relaxed text-ink-muted">{item.rationale}</p>
                    </button>
                  );
                })}

                <div className="flex items-center justify-between pt-3 border-t border-rule">
                  <span className="font-stamp text-xs text-ink-muted">3 / 11 REVIEWED</span>
                  <div className="flex items-center gap-2">
                    <Button size="sm" variant="secondary">
                      Override (O)
                    </Button>
                    <Button size="sm" variant="primary">
                      Approve (A)
                    </Button>
                  </div>
                </div>
              </div>
            }
          />
        </section>

        {/* Footer colophon */}
        <footer className="reveal reveal-4 flex flex-wrap items-baseline justify-between gap-4 pb-8 text-xs font-stamp text-ink-muted">
          <span>CLINICAL REASONING SIMULATOR · PHASE 1.5 MONOGRAPH SHELL</span>
          <span>NO INSTITUTIONAL ADOPTION CLAIMED · FORMATIVE ONLY</span>
        </footer>
      </main>
    </div>
  );
}

function Phase2Placeholder({ title }: { title: string }) {
  return (
    <div className="min-h-screen bg-paper px-5 py-16">
      <div className="mx-auto max-w-xl border border-rule bg-paper-elevated p-8 space-y-4">
        <Badge variant="draft">PHASE 2 ROUTE</Badge>
        <h1 className="type-heading">{title}</h1>
        <p className="text-sm leading-relaxed text-ink-muted">
          The Clinical Case Monograph foundation is live. This route will host the full interactive
          workflow in Phase 2.
        </p>
        <div className="pt-2">
          <Link to="/">
            <Button variant="secondary">Return to monograph shell</Button>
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
        <Route path="/" element={<MonographWorkbench />} />
        <Route path="/student" element={<Phase2Placeholder title="Student Encounter Flow" />} />
        <Route path="/faculty" element={<Phase2Placeholder title="Faculty Triage & Verifier" />} />
      </Routes>
    </BrowserRouter>
  );
}

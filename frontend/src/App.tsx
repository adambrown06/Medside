import { useState } from "react";
import { BrowserRouter, Link, Route, Routes } from "react-router-dom";
import { CheckCircle2, ShieldCheck, Stethoscope, AlertTriangle, HeartHandshake } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { SplitPane } from "@/components/ui/split-pane";
import { VoiceOrb, type VoiceState } from "@/components/ui/voice-orb";
import { AudioPlayer } from "@/components/ui/audio-player";

function DesignSystemShell() {
  const [voiceState, setVoiceState] = useState<VoiceState>("listening");
  const [highlighted, setHighlighted] = useState(true);

  return (
    <div className="min-h-screen bg-canvas-alabaster text-ink-charcoal">
      {/* Top Bar */}
      <header className="border-b border-border-hairline bg-surface-paper">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-teal text-white">
              <Stethoscope className="h-4 w-4" />
            </div>
            <div>
              <h1 className="text-sm font-semibold leading-tight">Clinical Reasoning Simulator</h1>
              <p className="font-stamp text-[11px] text-ink-slate">
                LOCAL DEMO · FORMATIVE PRACTICE ONLY
              </p>
            </div>
          </div>

          <nav className="flex items-center gap-2">
            <Link to="/student">
              <Button variant="secondary" size="sm">Student Flow</Button>
            </Link>
            <Link to="/faculty">
              <Button variant="primary" size="sm">Faculty Verifier</Button>
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-6 py-8">
        {/* Status & Semantic Tokens Strip */}
        <Card>
          <CardHeader>
            <div>
              <h2 className="text-base font-semibold">Clinical Editorial Calm — Design System</h2>
              <p className="text-sm text-ink-slate">
                AI finds evidence. Code verifies verbatim quotes. Faculty decide.
              </p>
            </div>
            <Badge variant="draft">NOT SCORED · DRAFT</Badge>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center gap-2.5">
            <Badge variant="verified">
              <CheckCircle2 className="h-3 w-3" /> VERIFIED · 03:42
            </Badge>
            <Badge variant="triage">
              <AlertTriangle className="h-3 w-3" /> NEEDS JUDGMENT
            </Badge>
            <Badge variant="override">FACULTY OVERRIDE</Badge>
            <Badge variant="teal">taught_in: FOM-Y1</Badge>
            <Button variant="safety" size="sm" className="ml-auto">
              <HeartHandshake className="h-3.5 w-3.5" /> Pause / Support
            </Button>
          </CardContent>
        </Card>

        {/* Voice Stage Preview */}
        <Card>
          <CardHeader>
            <div>
              <h2 className="text-base font-semibold">Calm Voice Stage Primitive</h2>
              <p className="text-sm text-ink-slate">
                Ready for <code className="font-stamp text-xs">@elevenlabs/react</code> status binding
              </p>
            </div>
            <div className="flex items-center gap-1.5">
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
          </CardHeader>
          <CardContent className="flex justify-center py-8">
            <VoiceOrb state={voiceState} label={`Patient · ${voiceState}`} />
          </CardContent>
        </Card>

        {/* 60/40 Glass-Box Split-Pane Preview */}
        <SplitPane
          left={
            <Card>
              <CardHeader>
                <h2 className="text-base font-semibold">Evidence Viewer (60% Pane)</h2>
                <Badge variant="teal">TRANSCRIPT</Badge>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="font-transcript space-y-3">
                  <p>
                    <span className="font-stamp mr-2 text-xs text-ink-slate">03:36 PATIENT</span>
                    My dad wasn&apos;t much older than me when it happened.
                  </p>
                  <p
                    className={
                      highlighted
                        ? "rounded-lg bg-trust-emerald-bg px-3 py-2 text-ink-charcoal ring-1 ring-trust-emerald/25 transition-all"
                        : "px-3 py-2"
                    }
                  >
                    <span className="font-stamp mr-2 text-xs text-trust-emerald">03:42 STUDENT</span>
                    I&apos;m sorry about your father. That must make this frightening.
                  </p>
                </div>
                <AudioPlayer durationSec={312} currentSec={222} />
              </CardContent>
            </Card>
          }
          right={
            <Card>
              <CardHeader>
                <h2 className="text-base font-semibold">Rubric Rail (40% Pane)</h2>
                <span className="font-stamp text-xs text-ink-slate">1 / 11</span>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="rounded-lg border border-border-hairline p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium">NURSE Empathy Response</span>
                    <Badge variant="verified">
                      <ShieldCheck className="h-3 w-3" /> VERIFIED · 03:42
                    </Badge>
                  </div>
                  <p className="text-xs text-ink-slate">
                    Acknowledged emotional cue directly following patient&apos;s family history disclosure.
                  </p>
                  <div className="flex items-center gap-2 pt-1">
                    <Button size="sm" variant="primary" onClick={() => setHighlighted(true)}>
                      Approve (A)
                    </Button>
                    <Button size="sm" variant="secondary" onClick={() => setHighlighted(false)}>
                      Override (O)
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          }
        />
      </main>
    </div>
  );
}

function Phase2Placeholder({ title }: { title: string }) {
  return (
    <div className="mx-auto max-w-2xl px-6 py-16 text-center space-y-4">
      <Badge variant="draft">PHASE 2 ROUTE</Badge>
      <h1 className="text-2xl font-semibold">{title}</h1>
      <p className="text-sm text-ink-slate">
        Design system foundation is ready. Full workflow screens will be implemented in Phase 2.
      </p>
      <Link to="/">
        <Button variant="secondary">Back to Design System</Button>
      </Link>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<DesignSystemShell />} />
        <Route path="/student" element={<Phase2Placeholder title="Student Encounter Flow" />} />
        <Route path="/faculty" element={<Phase2Placeholder title="Faculty Triage & Verifier" />} />
      </Routes>
    </BrowserRouter>
  );
}

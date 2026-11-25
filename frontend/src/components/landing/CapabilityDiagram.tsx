import { useState } from "react";
import { motion } from "framer-motion";
import { Mic, FileText, ShieldCheck, UserCheck, ArrowRight } from "lucide-react";

interface StageSpec {
  id: string;
  step: string;
  title: string;
  subtitle: string;
  detail: string;
  accentHex: string;
  tintHex: string;
  borderHex: string;
  icon: typeof Mic;
}

const STAGES: StageSpec[] = [
  {
    id: "voice",
    step: "01",
    title: "Voice Encounter",
    subtitle: "Live patient dialogue",
    detail:
      "Students speak naturally with a responsive patient persona that holds back unprompted clues until asked.",
    accentHex: "#0D9488",
    tintHex: "#F0FDFA",
    borderHex: "#99F6E4",
    icon: Mic,
  },
  {
    id: "note",
    step: "02",
    title: "Clinical Note",
    subtitle: "Structured reasoning",
    detail:
      "Immediately after the interview, students synthesize a problem summary, differential, workup, and reflection.",
    accentHex: "#2563EB",
    tintHex: "#EFF6FF",
    borderHex: "#BFDBFE",
    icon: FileText,
  },
  {
    id: "verify",
    step: "03",
    title: "Verbatim Check",
    subtitle: "Word-for-word proof",
    detail:
      "Every rubric item is anchored to an exact quote from the student’s own words—never guessed or invented.",
    accentHex: "#059669",
    tintHex: "#ECFDF5",
    borderHex: "#A7F3D0",
    icon: ShieldCheck,
  },
  {
    id: "release",
    step: "04",
    title: "Faculty Release",
    subtitle: "Clinician sign-off",
    detail:
      "Attending faculty review exceptions in minutes, add coaching notes, and control when feedback reaches the student.",
    accentHex: "#D97706",
    tintHex: "#FFFBEB",
    borderHex: "#FDE68A",
    icon: UserCheck,
  },
];

/**
 * Colorful interactive capability diagram (inspired by 21st.dev architecture flows).
 * Intentionally serves as the sole vibrant visual centerpiece on the calm landing page
 * while illustrating Medside's end-to-end flow without exposing proprietary UI.
 */
export function CapabilityDiagram() {
  const [activeId, setActiveId] = useState<string>("verify");
  const active = STAGES.find((s) => s.id === activeId) ?? STAGES[0];

  return (
    <section
      aria-label="How Medside works"
      className="reveal reveal-2 border-t border-accent/45 pt-14 space-y-6"
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="type-label text-accent">The Medside workflow</p>
          <h2 className="type-heading mt-1">From spoken interview to verified feedback.</h2>
        </div>
        <span className="text-xs text-ink-muted">Select a stage to inspect</span>
      </div>

      {/* Vibrant gradient-bordered stage container — the sole colorful centerpiece */}
      <div
        className="rounded-[10px] p-[1px]"
        style={{
          background:
            "linear-gradient(120deg, #0D9488 0%, #2563EB 35%, #059669 68%, #D97706 100%)",
        }}
      >
        <div className="rounded-[9px] bg-[#FFFFFF] p-5 sm:p-8 space-y-6">
          {/* Connected 4-Stage Pipeline */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-4 md:gap-4 items-stretch">
            {STAGES.map((stage, idx) => {
              const Icon = stage.icon;
              const isSelected = stage.id === activeId;
              return (
                <div key={stage.id} className="relative flex items-stretch gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveId(stage.id)}
                    onMouseEnter={() => setActiveId(stage.id)}
                    className="w-full text-left rounded-[6px] p-4 transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2"
                    style={{
                      backgroundColor: isSelected ? stage.tintHex : "#FAF8F4",
                      border: `1.5px solid ${isSelected ? stage.accentHex : "#E4DFD4"}`,
                    }}
                  >
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <span
                        className="inline-flex h-8 w-8 items-center justify-center rounded-[6px]"
                        style={{
                          backgroundColor: isSelected ? stage.accentHex : stage.tintHex,
                          color: isSelected ? "#FFFFFF" : stage.accentHex,
                        }}
                      >
                        <Icon className="h-4 w-4" />
                      </span>
                      <span
                        className="text-xs font-semibold tabular"
                        style={{ color: stage.accentHex }}
                      >
                        {stage.step}
                      </span>
                    </div>

                    <p className="font-serif text-lg text-ink leading-snug">{stage.title}</p>
                    <p className="text-xs text-ink-muted mt-0.5">{stage.subtitle}</p>
                  </button>

                  {idx < STAGES.length - 1 && (
                    <div
                      aria-hidden="true"
                      className="hidden md:flex items-center justify-center shrink-0 -mr-2 z-10 text-ink-muted/50"
                    >
                      <ArrowRight className="h-3.5 w-3.5" />
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Live Capability Readout */}
          <motion.div
            key={active.id}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18, ease: [0.2, 0, 0, 1] }}
            className="rounded-[6px] px-5 py-4 flex flex-wrap items-center justify-between gap-4"
            style={{
              backgroundColor: active.tintHex,
              border: `1px solid ${active.borderHex}`,
            }}
          >
            <div className="space-y-0.5 max-w-2xl">
              <p className="text-xs font-semibold" style={{ color: active.accentHex }}>
                Stage {active.step} · {active.title}
              </p>
              <p className="text-sm text-ink leading-relaxed">{active.detail}</p>
            </div>
            <span
              className="text-xs font-medium px-2.5 py-1 rounded-[6px]"
              style={{
                backgroundColor: "#FFFFFF",
                color: active.accentHex,
                border: `1px solid ${active.borderHex}`,
              }}
            >
              {active.subtitle}
            </span>
          </motion.div>
        </div>
      </div>
    </section>
  );
}

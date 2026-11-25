import { useState } from "react";
import { motion } from "framer-motion";

interface StageSpec {
  id: string;
  step: string;
  title: string;
  subtitle: string;
  detail: string;
  accentHex: string;
  tintHex: string;
}

const STAGES: StageSpec[] = [
  {
    id: "voice",
    step: "01",
    title: "Voice Encounter",
    subtitle: "Spoken patient interview",
    detail:
      "Students speak with a patient who answers naturally and holds back clues until asked.",
    accentHex: "#0D9488",
    tintHex: "#F0FDFA",
  },
  {
    id: "note",
    step: "02",
    title: "Clinical Note",
    subtitle: "Written reasoning",
    detail:
      "After the interview, students write a brief summary, differential, workup, and reflection.",
    accentHex: "#2563EB",
    tintHex: "#EFF6FF",
  },
  {
    id: "verify",
    step: "03",
    title: "Verbatim Check",
    subtitle: "Word-for-word proof",
    detail:
      "Every checklist item links to an exact quote from the student's own words, never guessed.",
    accentHex: "#059669",
    tintHex: "#ECFDF5",
  },
  {
    id: "release",
    step: "04",
    title: "Faculty Release",
    subtitle: "Clinician sign-off",
    detail:
      "Faculty review exceptions in minutes, add coaching notes, and release feedback to students.",
    accentHex: "#D97706",
    tintHex: "#FFFBEB",
  },
];

/**
 * Colorful interactive 4-stage capability rail.
 * Keeps the vibrant centerpiece while replacing stiff SaaS boxes with a clean,
 * continuous editorial rail and direct, plain-spoken copy.
 */
export function CapabilityDiagram() {
  const [activeId, setActiveId] = useState<string>("voice");
  const active = STAGES.find((s) => s.id === activeId) ?? STAGES[0];

  return (
    <section
      aria-label="How Medside works"
      className="reveal reveal-2 border-t border-accent/45 pt-14 space-y-6"
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="type-label text-accent">How it works</p>
          <h2 className="type-heading mt-1">From spoken interview to verified feedback.</h2>
        </div>
        <span className="text-xs text-ink-muted">Select a step</span>
      </div>

      {/* Vibrant gradient-framed continuous rail */}
      <div
        className="rounded-[8px] p-[1px]"
        style={{
          background:
            "linear-gradient(120deg, #0D9488 0%, #2563EB 35%, #059669 68%, #D97706 100%)",
        }}
      >
        <div className="rounded-[7px] bg-[#FFFFFF] overflow-hidden">
          <div className="grid grid-cols-1 md:grid-cols-4 divide-y md:divide-y-0 md:divide-x divide-rule">
            {STAGES.map((stage) => {
              const isSelected = stage.id === activeId;
              return (
                <button
                  key={stage.id}
                  type="button"
                  onClick={() => setActiveId(stage.id)}
                  onMouseEnter={() => setActiveId(stage.id)}
                  className="relative text-left px-6 py-6 transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset"
                  style={{
                    backgroundColor: isSelected ? stage.tintHex : "#FFFFFF",
                  }}
                >
                  {/* Colored top accent bar */}
                  <span
                    aria-hidden="true"
                    className="absolute top-0 left-0 right-0 h-[3px] transition-opacity duration-150"
                    style={{
                      backgroundColor: stage.accentHex,
                      opacity: isSelected ? 1 : 0.22,
                    }}
                  />

                  <span
                    className="block text-xs font-semibold tabular mb-2"
                    style={{ color: stage.accentHex }}
                  >
                    {stage.step}
                  </span>
                  <p className="font-serif text-xl text-ink leading-snug">{stage.title}</p>
                  <p className="text-xs text-ink-muted mt-1">{stage.subtitle}</p>
                </button>
              );
            })}
          </div>

          {/* Direct 1-line readout */}
          <motion.div
            key={active.id}
            initial={{ opacity: 0, y: 3 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.16, ease: [0.2, 0, 0, 1] }}
            className="border-t border-rule px-6 py-5 flex flex-wrap items-baseline gap-x-3 gap-y-1"
            style={{ backgroundColor: active.tintHex }}
          >
            <span className="text-sm font-semibold" style={{ color: active.accentHex }}>
              {active.title}:
            </span>
            <p className="text-sm text-ink leading-relaxed">{active.detail}</p>
          </motion.div>
        </div>
      </div>
    </section>
  );
}

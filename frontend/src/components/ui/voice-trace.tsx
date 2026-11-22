import { cn } from "@/lib/utils";

export type VoiceState = "idle" | "listening" | "speaking";

interface VoiceTraceProps {
  state: VoiceState;
  patientName?: string;
  elapsed?: string;
  className?: string;
}

const AMPLITUDES: Record<VoiceState, number[]> = {
  idle: [2, 2, 3, 2, 2, 2, 3, 2, 2, 2, 3, 2, 2, 2, 2, 3, 2, 2, 2, 2, 3, 2, 2, 2],
  listening: [3, 6, 11, 5, 8, 15, 9, 4, 12, 18, 10, 6, 14, 9, 5, 11, 16, 7, 4, 9, 13, 6, 4, 3],
  speaking: [6, 14, 24, 11, 20, 30, 16, 8, 26, 32, 18, 12, 28, 22, 10, 24, 31, 15, 9, 21, 27, 13, 8, 5],
};

const STATE_COPY: Record<VoiceState, string> = {
  idle: "MIC STANDBY · READY FOR OPENING QUESTION",
  listening: "STUDENT SPEAKING · TURN-TAKING CALIBRATED",
  speaking: "PATIENT RESPONDING · LIVE CAPTION ACTIVE",
};

/**
 * Clinical Acoustic Strip — a flat, instrument-grade horizontal trace inspired by
 * an ECG/oscilloscope strip. Zero glowing blobs or floating orbs.
 * Binds directly to @elevenlabs/react conversation status in Phase 2.
 */
export function VoiceTrace({
  state,
  patientName = "Robert Hale, 58M",
  elapsed = "03:42",
  className,
}: VoiceTraceProps) {
  const bars = AMPLITUDES[state];
  const isLive = state !== "idle";

  return (
    <figure
      className={cn("border border-rule bg-paper-elevated", className)}
      aria-label={`Live voice channel: ${state}`}
    >
      {/* Top instrument metadata bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule px-4 py-2 bg-paper-recessed/70">
        <div className="flex items-center gap-2.5">
          <span
            aria-hidden
            className={cn(
              "inline-block h-2 w-2 rounded-full",
              state === "speaking"
                ? "bg-accent"
                : state === "listening"
                  ? "bg-ink"
                  : "bg-rule-strong",
            )}
          />
          <span className="type-label text-ink">{patientName}</span>
        </div>
        <div className="flex items-center gap-4 font-stamp text-[11px] text-ink-muted">
          <span>AUDIO: DISCARDABLE</span>
          <span>TONE SCORING: OFF</span>
          <span className="text-ink font-medium">{elapsed}</span>
        </div>
      </div>

      {/* Horizontal acoustic trace SVG on hairline grid */}
      <div className="relative px-4 py-6 overflow-hidden">
        <svg
          viewBox="0 0 720 84"
          className="w-full h-20 block"
          role="img"
          aria-label={`Acoustic level trace showing ${state} state`}
        >
          {/* Baseline + subtle vertical time ticks */}
          <line x1="0" y1="42" x2="720" y2="42" stroke="var(--rule)" strokeWidth="1" />
          {[0, 120, 240, 360, 480, 600, 720].map((x) => (
            <line
              key={x}
              x1={x}
              y1="6"
              x2={x}
              y2="78"
              stroke="var(--rule)"
              strokeWidth="1"
              strokeDasharray="2 4"
            />
          ))}

          {/* Symmetric hairline acoustic bars */}
          {bars.map((amp, i) => {
            const x = 18 + i * 29;
            return (
              <g key={i}>
                <line
                  x1={x}
                  y1={42 - amp}
                  x2={x}
                  y2={42 + amp}
                  stroke={isLive ? "var(--accent)" : "var(--rule-strong)"}
                  strokeWidth={state === "speaking" ? "2.5" : "2"}
                  strokeLinecap="square"
                >
                  {isLive && (
                    <animate
                      attributeName="y1"
                      values={`${42 - amp};${42 - Math.max(3, Math.round(amp * 0.45))};${42 - amp}`}
                      dur={state === "speaking" ? "0.65s" : "1.1s"}
                      begin={`${(i % 6) * 0.09}s`}
                      repeatCount="indefinite"
                    />
                  )}
                  {isLive && (
                    <animate
                      attributeName="y2"
                      values={`${42 + amp};${42 + Math.max(3, Math.round(amp * 0.45))};${42 + amp}`}
                      dur={state === "speaking" ? "0.65s" : "1.1s"}
                      begin={`${(i % 6) * 0.09}s`}
                      repeatCount="indefinite"
                    />
                  )}
                </line>
              </g>
            );
          })}
        </svg>

        <figcaption className="mt-2 flex flex-wrap items-center justify-between gap-2 font-stamp text-[11px] text-ink-muted">
          <span>{STATE_COPY[state]}</span>
          <span>00:00 — 08:00 WINDOW</span>
        </figcaption>
      </div>
    </figure>
  );
}

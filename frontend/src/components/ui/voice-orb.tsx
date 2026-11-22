import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

export type VoiceState = "idle" | "listening" | "speaking";

interface VoiceOrbProps {
  state: VoiceState;
  label?: string;
  className?: string;
}

const BAR_HEIGHTS: Record<VoiceState, number[]> = {
  idle: [6, 8, 6, 8, 6, 8, 6],
  listening: [10, 18, 26, 16, 24, 14, 10],
  speaking: [14, 28, 34, 22, 32, 26, 14],
};

/**
 * Restrained clinical-teal Orb + LiveWaveform for the Calm Voice Stage.
 * Designed to bind directly to @elevenlabs/react conversation status.
 */
export function VoiceOrb({ state, label, className }: VoiceOrbProps) {
  const isActive = state !== "idle";

  return (
    <div className={cn("flex flex-col items-center gap-5", className)}>
      <div className="relative flex h-36 w-36 items-center justify-center">
        <motion.div
          aria-hidden
          className="absolute inset-0 rounded-full bg-brand-teal/12"
          animate={{
            scale: state === "speaking" ? [1, 1.16, 1] : state === "listening" ? [1, 1.08, 1] : 1,
            opacity: isActive ? [0.45, 0.8, 0.45] : 0.25,
          }}
          transition={{ duration: state === "speaking" ? 1.4 : 2.2, repeat: Infinity, ease: "easeInOut" }}
        />
        <motion.div
          className="relative flex h-24 w-24 items-center justify-center rounded-full bg-gradient-to-br from-[#148686] to-brand-teal shadow-md"
          animate={{ scale: state === "speaking" ? [1, 1.05, 1] : 1 }}
          transition={{ duration: 1.2, repeat: Infinity, ease: "easeInOut" }}
        >
          <div className="h-10 w-10 rounded-full bg-white/15 blur-[2px]" />
        </motion.div>
      </div>

      {/* Subtle LiveWaveform */}
      <div className="flex h-9 items-center gap-1.5" aria-label={`Voice status: ${state}`}>
        {BAR_HEIGHTS[state].map((h, i) => (
          <motion.span
            key={i}
            className={cn(
              "w-1 rounded-full",
              isActive ? "bg-brand-teal" : "bg-border-hairline",
            )}
            animate={{
              height: isActive ? [Math.max(6, h * 0.45), h, Math.max(6, h * 0.55)] : 6,
            }}
            transition={{
              duration: state === "speaking" ? 0.55 : 0.9,
              repeat: Infinity,
              delay: i * 0.07,
              ease: "easeInOut",
            }}
          />
        ))}
      </div>

      {label && (
        <span className="font-stamp text-xs uppercase tracking-wider text-ink-slate">
          {label}
        </span>
      )}
    </div>
  );
}

import { useState } from "react";
import { Pause, Play, Volume2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface AudioPlayerProps {
  durationSec?: number;
  currentSec?: number;
  onSeek?: (sec: number) => void;
  className?: string;
}

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

/**
 * Minimal synced scrub bar for optional faculty audio verification playback.
 * Hard rule: Audio is strictly for human verification and never fed into tone scoring.
 */
export function AudioPlayer({
  durationSec = 240,
  currentSec = 42,
  onSeek,
  className,
}: AudioPlayerProps) {
  const [playing, setPlaying] = useState(false);
  const [pos, setPos] = useState(currentSec);

  const handleChange = (val: number) => {
    setPos(val);
    onSeek?.(val);
  };

  return (
    <div
      className={cn(
        "flex flex-wrap items-center gap-3 rounded-lg border border-border-hairline bg-canvas-alabaster px-3.5 py-2.5",
        className,
      )}
    >
      <button
        type="button"
        onClick={() => setPlaying((p) => !p)}
        aria-label={playing ? "Pause audio" : "Play audio"}
        className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-teal text-white hover:bg-brand-teal-hover transition-colors cursor-pointer"
      >
        {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5 translate-x-0.5" />}
      </button>

      <span className="font-stamp text-xs text-ink-charcoal w-11">{formatTime(pos)}</span>

      <input
        type="range"
        min={0}
        max={durationSec}
        value={pos}
        onChange={(e) => handleChange(Number(e.target.value))}
        aria-label="Audio playback timeline"
        className="h-1.5 flex-1 min-w-28 accent-brand-teal cursor-pointer"
      />

      <span className="font-stamp text-xs text-ink-slate w-11 text-right">
        {formatTime(durationSec)}
      </span>

      <span className="inline-flex items-center gap-1 font-stamp text-[11px] text-ink-slate border-l border-border-hairline pl-3">
        <Volume2 className="h-3.5 w-3.5" />
        Playback only · Never tone-scored
      </span>
    </div>
  );
}

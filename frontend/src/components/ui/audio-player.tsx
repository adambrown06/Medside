import { useState } from "react";
import { Pause, Play } from "lucide-react";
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
 * Instrument-grade hairline scrub bar for optional faculty verification playback.
 * Hard rule: Audio is strictly for human verification and never fed into tone scoring.
 */
export function AudioPlayer({
  durationSec = 312,
  currentSec = 222,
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
        "flex flex-wrap items-center gap-3 border border-rule bg-paper-recessed/60 px-3.5 py-2.5",
        className,
      )}
    >
      <button
        type="button"
        onClick={() => setPlaying((p) => !p)}
        aria-label={playing ? "Pause encounter audio" : "Play encounter audio"}
        className="flex h-7 w-7 items-center justify-center rounded-[2px] border border-accent bg-accent text-paper-elevated hover:bg-accent-hover transition-colors cursor-pointer"
      >
        {playing ? (
          <Pause className="h-3.5 w-3.5" />
        ) : (
          <Play className="h-3.5 w-3.5 translate-x-0.5" />
        )}
      </button>

      <span className="font-stamp text-xs text-ink w-11">{formatTime(pos)}</span>

      <input
        type="range"
        min={0}
        max={durationSec}
        value={pos}
        onChange={(e) => handleChange(Number(e.target.value))}
        aria-label="Encounter audio timeline"
        className="h-1 flex-1 min-w-28 accent-accent cursor-pointer"
      />

      <span className="font-stamp text-xs text-ink-muted w-11 text-right">
        {formatTime(durationSec)}
      </span>

      <span className="font-stamp text-[11px] uppercase tracking-wider text-ink-muted border-l border-rule pl-3">
        Playback only · Never tone-scored
      </span>
    </div>
  );
}

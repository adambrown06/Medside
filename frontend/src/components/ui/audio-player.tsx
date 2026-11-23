import { useEffect, useRef } from "react";
import { Pause, Play } from "lucide-react";
import { cn } from "@/lib/utils";

interface AudioPlayerProps {
  durationSec: number;
  currentSec: number;
  playing: boolean;
  onTogglePlay: () => void;
  onSeek: (sec: number) => void;
  audioSrc?: string | null;
  purged?: boolean;
  onPurge?: () => void;
  className?: string;
}

export function formatTime(sec: number): string {
  const clamped = Math.max(0, Math.floor(sec));
  const m = Math.floor(clamped / 60);
  const s = clamped % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

/**
 * Controlled hairline scrub bar for optional faculty verification playback.
 * Streams real recorded audio when audioSrc is present; falls back cleanly to timer sync.
 * Hard rule: Audio is strictly for human verification and never fed into tone scoring.
 */
export function AudioPlayer({
  durationSec,
  currentSec,
  playing,
  onTogglePlay,
  onSeek,
  audioSrc,
  purged = false,
  onPurge,
  className,
}: AudioPlayerProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Sync HTML5 audio playback when a real ElevenLabs recording is attached
  useEffect(() => {
    const el = audioRef.current;
    if (!el || !audioSrc) return;
    if (playing) {
      void el.play().catch(() => {});
    } else {
      el.pause();
    }
  }, [playing, audioSrc]);

  // Fallback interval progression when no real audio file is attached (e.g. text-only encounter)
  useEffect(() => {
    if (!playing || audioSrc) return;
    const id = window.setInterval(() => {
      onSeek(currentSec >= durationSec ? 0 : currentSec + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [playing, audioSrc, currentSec, durationSec, onSeek]);

  const handleRangeChange = (sec: number) => {
    if (audioRef.current && audioSrc) {
      audioRef.current.currentTime = sec;
    }
    onSeek(sec);
  };

  return (
    <div
      className={cn(
        "flex flex-wrap items-center gap-3 border border-rule bg-paper-recessed/70 px-3.5 py-2.5",
        className,
      )}
    >
      {audioSrc && !purged && (
        <audio
          ref={audioRef}
          src={audioSrc}
          onTimeUpdate={(e) => onSeek(Math.floor(e.currentTarget.currentTime))}
          onEnded={() => {
            if (playing) onTogglePlay();
          }}
        />
      )}

      <button
        type="button"
        disabled={purged}
        onClick={onTogglePlay}
        aria-label={playing ? "Pause encounter audio" : "Play encounter audio"}
        className="flex h-7 w-7 items-center justify-center rounded-[2px] border border-accent bg-accent text-paper-elevated hover:bg-accent-hover transition-colors cursor-pointer disabled:opacity-40"
      >
        {playing ? (
          <Pause className="h-3.5 w-3.5" />
        ) : (
          <Play className="h-3.5 w-3.5 translate-x-0.5" />
        )}
      </button>

      <span className="font-stamp text-xs text-ink w-11">{formatTime(currentSec)}</span>

      <input
        type="range"
        min={0}
        max={durationSec}
        disabled={purged}
        value={currentSec}
        onChange={(e) => handleRangeChange(Number(e.target.value))}
        aria-label="Encounter audio timeline"
        className="h-1 flex-1 min-w-28 accent-accent cursor-pointer disabled:opacity-40"
      />

      <span className="font-stamp text-xs text-ink-muted w-11 text-right">
        {formatTime(durationSec)}
      </span>

      <span className="font-stamp text-[11px] uppercase tracking-wider text-ink-muted border-l border-rule pl-3">
        {purged ? "Audio purged" : "Verification playback · Zero tone scoring"}
      </span>

      {onPurge && !purged && (
        <button
          type="button"
          onClick={onPurge}
          className="font-stamp text-[10px] uppercase tracking-wider text-highlight hover:underline ml-auto cursor-pointer"
        >
          Purge Audio
        </button>
      )}
    </div>
  );
}

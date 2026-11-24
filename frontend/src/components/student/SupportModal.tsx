import { Button } from "@/components/ui/button";

interface SupportModalProps {
  open: boolean;
  onResume: () => void;
  onExit: () => void;
}

/**
 * Calm, non-alarming Pause / Support exit ramp for emotional safety.
 * Pausing or exiting carries zero academic penalty.
 */
export function SupportModal({ open, onResume, onExit }: SupportModalProps) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="support-dialog-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/35 px-4"
    >
      <div className="w-full max-w-md border border-rule bg-paper-elevated p-7 space-y-5">
        <div className="space-y-1.5">
          <p className="type-label text-highlight">Session Paused · No Penalty</p>
          <h2 id="support-dialog-title" className="type-heading">
            Take a moment if you need one.
          </h2>
          <p className="text-sm leading-relaxed text-ink-muted">
            Clinical simulations—especially difficult conversations—can bring up real stress. Your
            timer is paused, and stepping away never affects your standing.
          </p>
        </div>

        <div className="border-t border-b border-rule py-3.5 space-y-1.5 text-xs font-stamp text-ink-muted">
          <p className="text-ink">SUPPORT RESOURCES</p>
          <p>Campus Student Wellness &amp; Counseling · Contact your institution’s student affairs desk</p>
          <p>988 Suicide &amp; Crisis Lifeline · Call or text 988 (24/7, free &amp; confidential)</p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <Button variant="safety" size="sm" onClick={onExit}>
            Leave Encounter
          </Button>
          <Button variant="primary" size="sm" onClick={onResume}>
            Resume When Ready
          </Button>
        </div>
      </div>
    </div>
  );
}

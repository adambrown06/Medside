import { getEvidenceLinks, rubricStatus } from "@/data/facultyQueue";
import { Link, useParams } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatTime } from "@/components/ui/audio-player";
import { getEncounterById, type NoteSectionKey } from "@/data/encounterStore";

const NOTE_SECTION_LABELS: Record<NoteSectionKey, string> = {
  problemRepresentation: "Summary Statement (Problem Representation)",
  differential: "Prioritized Differential Diagnosis",
  tests: "Initial Diagnostic Workup",
  uncertainty: "Uncertainty & Self-Reflection",
};

export function StudentFeedback() {
  const { encounterId } = useParams<{ encounterId: string }>();
  const encounter = encounterId ? getEncounterById(encounterId) : undefined;

  if (!encounter) {
    return (
      <div className="min-h-screen bg-paper flex items-center justify-center px-5">
        <div className="max-w-md w-full border border-rule bg-paper-elevated p-8 space-y-4">
          <p className="type-label text-highlight">Encounter Not Found</p>
          <h1 className="type-heading">We couldn’t locate that encounter.</h1>
          <Link to="/student/hub">
            <Button variant="secondary" size="sm">
              Return to Student Hub
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  // Strictly enforce faculty release gate
  if (encounter.status !== "released" || !encounter.review) {
    return (
      <div className="min-h-screen bg-paper flex items-center justify-center px-5">
        <div className="max-w-lg w-full border border-rule bg-paper-elevated p-8 space-y-5">
          <Badge variant="triage">AWAITING FACULTY REVIEW</Badge>
          <h1 className="type-heading">Feedback has not been released yet.</h1>
          <p className="text-sm leading-relaxed text-ink-muted">
            Your encounter for <strong>{encounter.caseTitle}</strong> is currently with faculty for
            verification. Formative feedback becomes visible here as soon as your reviewer signs
            off.
          </p>
          <Link to="/student/hub">
            <Button variant="primary" size="sm">
              Return to Student Hub
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  const { review } = encounter;
  const earned =
    review.earnedPoints ??
    encounter.items.filter(
      (i) => rubricStatus(i.aiStatus, review.decisions[i.id]) === "verified",
    ).length;
  const possible = review.possiblePoints ?? encounter.items.length;
  const pct = possible > 0 ? Math.round((earned / possible) * 100) : 0;
  const gradeDisplay = review.gradeLabel || "Pass · Proficient";
  const noteKeys: NoteSectionKey[] = [
    "problemRepresentation",
    "differential",
    "tests",
    "uncertainty",
  ];

  return (
    <div className="min-h-screen bg-paper text-ink">
      <header className="border-b border-rule bg-paper sticky top-0 z-20">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-5 py-3.5 sm:px-8">
          <div className="flex items-baseline gap-3">
            <Link to="/student/hub" className="font-serif text-base font-medium text-ink">
              ← Student Hub
            </Link>
            <span className="font-stamp text-[11px] uppercase tracking-wider text-ink-muted">
              {encounter.caseTitle} · {encounter.patientLabel}
            </span>
          </div>
          <Badge variant="verified">FORMATIVE FEEDBACK RELEASED</Badge>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-5 py-10 sm:px-8 space-y-10">
        {/* Reviewer Attribution, Formative Grade & Overall Band */}
        <section className="reveal reveal-1 border border-rule bg-paper-elevated p-6 sm:p-8 space-y-6">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-12 items-start border-b border-rule pb-6">
            <div className="md:col-span-8 space-y-1.5">
              <p className="type-label text-accent">Faculty-Verified Formative Assessment</p>
              <h1 className="type-display">{gradeDisplay}</h1>
              <p className="text-sm text-ink-muted">{review.finalBand}</p>
              <p className="font-stamp text-xs text-ink-muted pt-1">
                REVIEWED BY <strong className="text-ink">{review.reviewedBy}</strong> ·{" "}
                {review.reviewedAt} · {encounter.studentId}
              </p>
            </div>

            <div className="md:col-span-4 border-t border-rule pt-4 md:border-t-0 md:border-l md:pl-6 md:pt-0 space-y-2">
              <p className="font-stamp text-[10px] uppercase tracking-wider text-ink-muted">
                RUBRIC SCORE
              </p>
              <div className="flex items-baseline gap-2.5">
                <span className="font-display text-4xl font-semibold text-ink">{pct}%</span>
                <span className="font-stamp text-xs text-ink-muted">
                  ({earned} / {possible} criteria met)
                </span>
              </div>
              <div className="h-1.5 w-full bg-paper-recessed overflow-hidden">
                <div className="h-full bg-accent transition-all" style={{ width: `${pct}%` }} />
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <p className="type-label text-ink-muted">Overall Faculty Coaching</p>
            <p className="text-sm leading-relaxed text-ink whitespace-pre-line">
              {review.overallFeedback}
            </p>
          </div>
        </section>

        {/* Timestamped Coaching Pins from Faculty */}
        {review.transcriptPins.length > 0 && (
          <section className="reveal reveal-2 space-y-4">
            <div>
              <p className="type-label text-ink-muted">01 / Timestamped Interview Direction</p>
              <h2 className="type-heading mt-1">Moments flagged by {review.reviewedBy}</h2>
            </div>

            <div className="divide-y divide-rule border-t border-b border-rule bg-paper-elevated">
              {review.transcriptPins.map((pin) => {
                const turn = encounter.transcript[pin.turnIndex];
                return (
                  <div key={pin.id} className="p-5 space-y-2">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <Badge variant="verified">{formatTime(pin.timeSec)}</Badge>
                      <Badge variant="accent">{pin.tag}</Badge>
                    </div>
                    {turn && (
                      <p className="border-l-2 border-accent pl-3 text-sm text-ink-muted italic">
                        “{turn.text}”
                      </p>
                    )}
                    <p className="text-sm text-ink">{pin.note}</p>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Verified Rubric Evidence */}
        <section className="reveal reveal-2 space-y-4">
          <div>
            <p className="type-label text-ink-muted">02 / Verified Rubric Evidence</p>
            <h2 className="type-heading mt-1">Observed behaviors &amp; verbatim quotes</h2>
          </div>

          <div className="divide-y divide-rule border-t border-b border-rule bg-paper-elevated">
            {encounter.items.map((item) => {
              const status = rubricStatus(item.aiStatus, review.decisions[item.id]);
              const badgeVariant = status === "verified" ? "verified" : "triage";
              const badgeLabel = status === "verified" ? "VERIFIED" : "OPPORTUNITY";

              return (
                <div key={item.id} className="p-5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-stamp text-[11px] uppercase tracking-wider text-ink-muted">
                      {item.domain}
                    </span>
                    <Badge variant={badgeVariant}>{badgeLabel}</Badge>
                  </div>
                  <p className="font-serif text-base text-ink">{item.criterion}</p>
                  {(() => {
                    const links = getEvidenceLinks(review.decisions[item.id]);
                    if (links.length > 0) {
                      return (
                        <div className="space-y-1.5">
                          {links.map((lk) => (
                            <p
                              key={lk.turnIndex}
                              className="border-l-2 border-accent bg-accent-tint/60 pl-3 py-1.5 text-sm text-ink"
                            >
                              “{lk.quote}”
                            </p>
                          ))}
                        </div>
                      );
                    }
                    return item.quote ? (
                      <p className="border-l-2 border-accent bg-accent-tint/60 pl-3 py-1.5 text-sm text-ink">
                        “{item.quote}”
                      </p>
                    ) : null;
                  })()}
                  <p className="text-xs text-ink-muted">{item.rationale}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Post-Encounter Note with Faculty Section Comments */}
        <section className="reveal reveal-3 space-y-4">
          <div>
            <p className="type-label text-ink-muted">03 / Post-Encounter Clinical Note</p>
            <h2 className="type-heading mt-1">Your reasoning &amp; faculty annotations</h2>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {noteKeys.map((key) => {
              const fb = review.noteFeedback[key];
              const content =
                key === "differential"
                  ? encounter.note.differential.join(" · ")
                  : key === "tests"
                    ? encounter.note.tests.join(" · ")
                    : encounter.note[key];

              return (
                <div key={key} className="border border-rule bg-paper-elevated p-5 space-y-3">
                  <p className="type-label text-ink-muted">{NOTE_SECTION_LABELS[key]}</p>
                  <p className="text-sm text-ink leading-relaxed">{content || "—"}</p>
                  {fb && (
                    <div className="border-l-2 border-accent bg-accent-tint/70 px-3 py-2 space-y-1">
                      <span className="font-stamp text-[10px] uppercase tracking-wider text-accent">
                        {review.reviewedBy} · {fb.tag}
                      </span>
                      <p className="text-xs text-ink">{fb.comment}</p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
}

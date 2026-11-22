import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FACULTY_ENCOUNTERS } from "@/data/facultyQueue";

export function FacultyQueue() {
  const navigate = useNavigate();
  const [caseFilter, setCaseFilter] = useState("ALL");

  const caseTitles = ["ALL", ...Array.from(new Set(FACULTY_ENCOUNTERS.map((e) => e.caseTitle)))];
  const filtered =
    caseFilter === "ALL"
      ? FACULTY_ENCOUNTERS
      : FACULTY_ENCOUNTERS.filter((e) => e.caseTitle === caseFilter);

  return (
    <div className="min-h-screen bg-paper text-ink">
      <header className="border-b border-rule bg-paper sticky top-0 z-20">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-3.5 sm:px-8">
          <div className="flex items-baseline gap-6">
            <Link to="/" className="font-serif text-lg font-medium text-ink">
              Clinical Reasoning Simulator
            </Link>
            <nav aria-label="Faculty sections" className="flex items-center gap-5 text-xs font-stamp uppercase tracking-wider">
              <Link to="/faculty/queue" className="text-accent border-b border-accent pb-0.5">
                Review Queue
              </Link>
              <Link to="/faculty/cases" className="text-ink-muted hover:text-ink">
                Case Library
              </Link>
            </nav>
          </div>

          <div className="flex items-center gap-3">
            <Link to="/faculty/cases">
              <Button variant="primary" size="sm">
                + Create Case
              </Button>
            </Link>
            <Link to="/faculty">
              <Button variant="secondary" size="sm">
                Sign Out
              </Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-5 py-10 sm:px-8 space-y-10">
        {/* Header + Agreement Telemetry Strip */}
        <section className="reveal reveal-1 grid grid-cols-1 gap-6 lg:grid-cols-12 items-end border-b border-rule pb-8">
          <div className="lg:col-span-7 space-y-2">
            <p className="type-label text-accent">Exception-First Triage Queue</p>
            <h1 className="type-display">Encounters awaiting verification.</h1>
            <p className="text-sm text-ink-muted max-w-xl leading-relaxed">
              Each encounter includes an AI-generated pre-grade, transcript summary, and verbatim
              evidence map. Nothing reaches students until you release it.
            </p>
          </div>

          <dl className="lg:col-span-5 grid grid-cols-3 border border-rule bg-paper-elevated divide-x divide-rule">
            <div className="p-4">
              <dt className="font-stamp text-[10px] uppercase tracking-wider text-ink-muted">
                IN QUEUE
              </dt>
              <dd className="font-serif text-2xl text-ink mt-1">{FACULTY_ENCOUNTERS.length}</dd>
            </div>
            <div className="p-4">
              <dt className="font-stamp text-[10px] uppercase tracking-wider text-ink-muted">
                FLAGGED ITEMS
              </dt>
              <dd className="font-serif text-2xl text-highlight mt-1">1</dd>
            </div>
            <div className="p-4">
              <dt className="font-stamp text-[10px] uppercase tracking-wider text-ink-muted">
                TARGET REVIEW
              </dt>
              <dd className="font-serif text-2xl text-accent mt-1">&lt; 3m</dd>
            </div>
          </dl>
        </section>

        {/* Filter Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {caseTitles.map((title) => (
              <Button
                key={title}
                size="sm"
                variant={caseFilter === title ? "primary" : "secondary"}
                onClick={() => setCaseFilter(title)}
              >
                {title === "ALL" ? "All Cases" : title}
              </Button>
            ))}
          </div>
          <span className="font-stamp text-xs text-ink-muted">
            SHOWING {filtered.length} OF {FACULTY_ENCOUNTERS.length} ENCOUNTERS
          </span>
        </div>

        {/* Queue List */}
        <section className="reveal reveal-2 divide-y divide-rule border-t border-b border-rule bg-paper-elevated">
          {filtered.map((enc) => {
            const flaggedCount = enc.items.filter(
              (i) => i.aiStatus === "flagged" || i.aiStatus === "not_found",
            ).length;

            return (
              <div
                key={enc.id}
                className="grid grid-cols-1 gap-4 p-6 md:grid-cols-12 md:items-center hover:bg-paper-recessed/35 transition-colors"
              >
                <div className="md:col-span-5 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-serif text-xl text-ink">{enc.caseTitle}</h2>
                    <Badge variant="draft">AI PRE-GRADED</Badge>
                  </div>
                  <p className="text-xs font-stamp text-ink-muted">
                    {enc.studentId} · {enc.cohort} · {enc.patientLabel} · {enc.submittedAt}
                  </p>
                  <p className="text-xs text-ink-muted line-clamp-2 pt-0.5">
                    {enc.aiDraft.transcriptSummary}
                  </p>
                </div>

                <div className="md:col-span-3 space-y-1">
                  <p className="font-stamp text-[10px] uppercase tracking-wider text-ink-muted">
                    AI SUGGESTED BAND
                  </p>
                  <p className="text-sm font-medium text-ink">{enc.aiDraft.suggestedBand}</p>
                </div>

                <div className="md:col-span-2 space-y-1">
                  {flaggedCount > 0 ? (
                    <Badge variant="triage">{flaggedCount} NEEDS JUDGMENT</Badge>
                  ) : (
                    <Badge variant="verified">ALL VERIFIED</Badge>
                  )}
                  <p className="font-stamp text-[11px] text-ink-muted">~{enc.estMinutes} MIN</p>
                </div>

                <div className="md:col-span-2 flex md:justify-end">
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => navigate(`/faculty/review/${enc.id}`)}
                  >
                    Verify &amp; Release
                  </Button>
                </div>
              </div>
            );
          })}
        </section>
      </main>
    </div>
  );
}

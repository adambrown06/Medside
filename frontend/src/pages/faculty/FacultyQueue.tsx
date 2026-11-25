import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { MedsideLogo } from "@/components/ui/MedsideLogo";
import {
  deleteEncounter,
  getReleasedEncounters,
  getUngradedEncounters,
} from "@/data/encounterStore";

export function FacultyQueue() {
  const navigate = useNavigate();
  const facultyId = sessionStorage.getItem("crs_faculty_id") || "Dr. Elena Vance, MD";

  const [view, setView] = useState<"ungraded" | "released">("ungraded");
  const [caseFilter, setCaseFilter] = useState("ALL");
  const [, setRefresh] = useState(0);

  const ungraded = getUngradedEncounters();
  const released = getReleasedEncounters();
  const activeList = view === "ungraded" ? ungraded : released;

  const caseTitles = ["ALL", ...Array.from(new Set(activeList.map((e) => e.caseTitle)))];
  const filtered =
    caseFilter === "ALL"
      ? activeList
      : activeList.filter((e) => e.caseTitle === caseFilter);

  const totalFlagged = ungraded.reduce(
    (sum, e) => sum + e.items.filter((i) => i.aiStatus === "flagged").length,
    0,
  );

  return (
    <div className="min-h-screen bg-paper text-ink">
      <header className="border-b border-rule bg-paper-elevated sticky top-0 z-20">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-3.5 sm:px-8">
          <div className="flex flex-wrap items-center gap-6">
            <MedsideLogo />
            <nav
              aria-label="Faculty sections"
              className="flex items-center gap-5 text-xs font-stamp uppercase tracking-wider"
            >
              <Link to="/faculty/queue" className="text-accent border-b border-accent pb-0.5">
                Review Queue
              </Link>
              <Link to="/faculty/cases" className="text-ink-muted hover:text-ink">
                Case Library
              </Link>
            </nav>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden md:inline font-stamp text-[11px] uppercase tracking-wider text-ink-muted">
              REVIEWER: <strong className="text-ink">{facultyId}</strong>
            </span>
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
        {/* Header + Queue Telemetry */}
        <section className="reveal reveal-1 grid grid-cols-1 gap-6 lg:grid-cols-12 items-end border-b border-rule pb-8">
          <div className="lg:col-span-7 space-y-2">
            <p className="type-label text-accent">
              Ungraded Review Queue · Prevents Duplicate Grading
            </p>
            <h1 className="type-display">Encounters awaiting verification.</h1>
            <p className="text-sm text-ink-muted max-w-xl leading-relaxed">
              Only ungraded student submissions appear in the active queue. Once you release an
              encounter, it moves to the Released Archive and becomes visible to the student under{" "}
              <strong className="text-ink">{facultyId}</strong>.
            </p>
          </div>

          <dl className="lg:col-span-5 grid grid-cols-3 border border-rule bg-paper-elevated divide-x divide-rule">
            <div className="p-4">
              <dt className="font-stamp text-[10px] uppercase tracking-wider text-ink-muted">
                UNGRADED
              </dt>
              <dd className="font-serif text-2xl text-ink mt-1">{ungraded.length}</dd>
            </div>
            <div className="p-4">
              <dt className="font-stamp text-[10px] uppercase tracking-wider text-ink-muted">
                FLAGGED
              </dt>
              <dd className="font-serif text-2xl text-highlight mt-1">{totalFlagged}</dd>
            </div>
            <div className="p-4">
              <dt className="font-stamp text-[10px] uppercase tracking-wider text-ink-muted">
                RELEASED
              </dt>
              <dd className="font-serif text-2xl text-accent mt-1">{released.length}</dd>
            </div>
          </dl>
        </section>

        {/* Queue Status & Case Filter Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant={view === "ungraded" ? "primary" : "secondary"}
              onClick={() => {
                setView("ungraded");
                setCaseFilter("ALL");
              }}
            >
              Ungraded Queue ({ungraded.length})
            </Button>
            <Button
              size="sm"
              variant={view === "released" ? "primary" : "secondary"}
              onClick={() => {
                setView("released");
                setCaseFilter("ALL");
              }}
            >
              Released Archive ({released.length})
            </Button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {caseTitles.map((title) => (
              <Button
                key={title}
                size="sm"
                variant={caseFilter === title ? "primary" : "ghost"}
                onClick={() => setCaseFilter(title)}
              >
                {title === "ALL" ? "All Cases" : title}
              </Button>
            ))}
          </div>
        </div>

        {/* Queue List */}
        {filtered.length === 0 ? (
          <div className="border border-rule bg-paper-elevated p-10 text-center space-y-2">
            <p className="type-label text-ink-muted">Queue Clear</p>
            <p className="font-serif text-xl text-ink">
              {view === "ungraded"
                ? "All submitted student encounters have been reviewed and released."
                : "No released encounters yet."}
            </p>
          </div>
        ) : (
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
                      {enc.status === "released" ? (
                        <Badge variant="verified">RELEASED</Badge>
                      ) : (
                        <Badge variant="draft">AI PRE-GRADED</Badge>
                      )}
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
                      {enc.status === "released" && enc.review
                        ? `REVIEWED BY ${enc.review.reviewedBy}`
                        : "AI SUGGESTED BAND"}
                    </p>
                    <p className="text-sm font-medium text-ink">
                      {enc.status === "released" && enc.review
                        ? enc.review.finalBand
                        : enc.aiDraft.suggestedBand}
                    </p>
                  </div>

                  <div className="md:col-span-2 space-y-1">
                    {enc.status === "released" ? (
                      <Badge variant="verified">SIGNED OFF</Badge>
                    ) : flaggedCount > 0 ? (
                      <Badge variant="triage">{flaggedCount} NEEDS JUDGMENT</Badge>
                    ) : (
                      <Badge variant="verified">ALL VERIFIED</Badge>
                    )}
                    <p className="font-stamp text-[11px] text-ink-muted">~{enc.estMinutes} MIN</p>
                  </div>

                  <div className="md:col-span-2 flex md:justify-end items-center gap-2">
                    <Button
                      variant={enc.status === "released" ? "secondary" : "primary"}
                      size="sm"
                      onClick={() => navigate(`/faculty/review/${enc.id}`)}
                    >
                      {enc.status === "released" ? "View Record" : "Verify & Release"}
                    </Button>
                    <Button
                      variant="safety"
                      size="sm"
                      onClick={() => {
                        deleteEncounter(enc.id);
                        setRefresh((r) => r + 1);
                      }}
                    >
                      Delete
                    </Button>
                  </div>
                </div>
              );
            })}
          </section>
        )}
      </main>
    </div>
  );
}

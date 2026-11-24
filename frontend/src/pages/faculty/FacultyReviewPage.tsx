import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { SiteHeader } from "@/components/SiteHeader";
import { ItemStatusLabel, type ItemStatus } from "@/components/StatusIndicator";
import {
  getEncounter,
  updateEncounterReview,
  type EvidenceItem,
} from "@/data/simulatorStore";

/**
 * Screen 9 — Faculty review.
 * Two columns that feel like one document:
 * Left: readable dialogue transcript (or post-encounter note), softly highlighting
 * quoted evidence when an item is selected on the right.
 * Right: skills sorted with "Needs review" first, per-item "Change" text action,
 * single comment box, primary "Release feedback" button (blocked until all attention
 * items are resolved), and secondary "Reject" text link.
 */
export function FacultyReviewPage() {
  const { encounterId } = useParams<{ encounterId: string }>();
  const navigate = useNavigate();
  const facultyName = sessionStorage.getItem("crs_faculty_name") || "Dr. Elena Vance";

  const initial = encounterId ? getEncounter(encounterId) : undefined;

  // Sort items with "needs_review" first so faculty see exceptions immediately
  const [items, setItems] = useState<EvidenceItem[]>(() =>
    initial
      ? [...initial.items].sort((a, b) =>
          a.status === "needs_review" && b.status !== "needs_review"
            ? -1
            : a.status !== "needs_review" && b.status === "needs_review"
              ? 1
              : 0,
        )
      : [],
  );
  const [selectedId, setSelectedId] = useState<string>(() => items[0]?.id ?? "");
  const [leftView, setLeftView] = useState<"transcript" | "note">("transcript");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editStatus, setEditStatus] = useState<Exclude<ItemStatus, "needs_review">>("met");
  const [editReason, setEditReason] = useState("");
  const [comment, setComment] = useState(initial?.facultyComment ?? "");
  const [status, setStatus] = useState(initial?.status ?? "needs_review");

  const turnRefs = useRef<Record<number, HTMLLIElement | null>>({});

  const selectedItem = useMemo(
    () => items.find((i) => i.id === selectedId) ?? items[0],
    [items, selectedId],
  );

  // Smoothly scroll transcript to the quoted turn whenever a transcript item is selected
  useEffect(() => {
    if (!selectedItem || selectedItem.noteField) return;
    if (selectedItem.turnIndex === undefined) return;
    const el = turnRefs.current[selectedItem.turnIndex];
    if (el) {
      el.scrollIntoView({ block: "center", behavior: "smooth" });
    }
  }, [selectedItem, leftView]);

  if (!initial) {
    return (
      <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column" }}>
        <SiteHeader />
        <main className="shell page-enter" style={{ paddingTop: "var(--space-12)" }}>
          <h1 className="t-lg" style={{ marginBottom: "var(--space-2)" }}>
            Encounter not found
          </h1>
          <p className="t-sm" style={{ color: "var(--ink-muted)", marginBottom: "var(--space-4)" }}>
            This encounter could not be loaded.
          </p>
          <Link to="/faculty/queue" className="text-link">
            Return to queue
          </Link>
        </main>
      </div>
    );
  }

  const unresolvedCount = items.filter((i) => i.status === "needs_review").length;
  const isFinalized = status !== "needs_review";

  const handleSelectItem = (item: EvidenceItem) => {
    setSelectedId(item.id);
    if (item.noteField) {
      setLeftView("note");
    } else {
      setLeftView("transcript");
    }
  };

  const openChange = (item: EvidenceItem) => {
    setSelectedId(item.id);
    setEditingId(item.id);
    setEditStatus(item.status === "needs_review" ? "not_found" : item.status);
    setEditReason(item.facultyReason ?? "");
  };

  const saveChange = (itemId: string) => {
    setItems((prev) =>
      prev.map((item) =>
        item.id === itemId
          ? {
              ...item,
              status: editStatus,
              facultyReason: editReason.trim() || undefined,
              reason: editReason.trim() || item.reason,
            }
          : item,
      ),
    );
    setEditingId(null);
    setEditReason("");
  };

  const handleDecision = (nextStatus: "released" | "rejected") => {
    if (nextStatus === "released" && unresolvedCount > 0) return;
    updateEncounterReview(initial.id, {
      status: nextStatus,
      items,
      facultyComment: comment.trim(),
      reviewedBy: facultyName,
    });
    setStatus(nextStatus);
    navigate("/faculty/queue");
  };

  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column" }}>
      <SiteHeader
        right={
          <Link to="/faculty/queue" className="text-link text-link-muted">
            Back to queue
          </Link>
        }
      />

      <main
        className="shell page-enter"
        style={{
          flex: 1,
          paddingTop: "var(--space-6)",
          paddingBottom: "var(--space-12)",
        }}
      >
        {/* Continuous document title carrying over from the queue row */}
        <div
          style={{
            borderBottom: "1px solid var(--rule)",
            paddingBottom: "var(--space-4)",
            marginBottom: "var(--space-6)",
          }}
        >
          <p className="t-xs tabular" style={{ marginBottom: "4px" }}>
            {initial.studentCode} · {initial.patientLabel} · {initial.submittedLabel}
          </p>
          <h1 className="t-xl">{initial.scenarioTitle}</h1>
        </div>

        {/* Two columns that feel like one document */}
        <div className="review-grid">
          {/* Left column — Readable transcript & post-encounter note */}
          <section className="review-left">
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "24px",
                borderBottom: "1px solid var(--rule)",
                paddingBottom: "var(--space-2)",
                marginBottom: "var(--space-4)",
              }}
            >
              <button
                type="button"
                className={`text-link ${leftView === "transcript" ? "" : "text-link-muted"}`}
                aria-pressed={leftView === "transcript"}
                onClick={() => setLeftView("transcript")}
              >
                Transcript
              </button>
              <button
                type="button"
                className={`text-link ${leftView === "note" ? "" : "text-link-muted"}`}
                aria-pressed={leftView === "note"}
                onClick={() => setLeftView("note")}
              >
                Post-encounter note
              </button>
            </div>

            {leftView === "transcript" ? (
              initial.turns.length === 0 ? (
                <p className="t-sm" style={{ color: "var(--ink-muted)" }}>
                  No transcript turns were recorded for this encounter.
                </p>
              ) : (
                <ol
                  style={{
                    listStyle: "none",
                    padding: 0,
                    margin: 0,
                    display: "grid",
                    gap: "var(--space-3)",
                  }}
                >
                  {initial.turns.map((turn) => {
                    const isHighlighted =
                      selectedItem?.turnIndex === turn.index && !selectedItem?.noteField;
                    return (
                      <li
                        key={turn.index}
                        ref={(el) => {
                          turnRefs.current[turn.index] = el;
                        }}
                        style={{
                          padding: "10px 14px",
                          borderLeft: isHighlighted
                            ? "2px solid var(--accent)"
                            : "2px solid transparent",
                          backgroundColor: isHighlighted ? "var(--accent-tint)" : "transparent",
                          transition:
                            "background-color var(--dur-enter) var(--ease), border-color var(--dur-enter) var(--ease)",
                        }}
                      >
                        <div
                          className="t-xs tabular"
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            marginBottom: "4px",
                          }}
                        >
                          <span style={{ fontWeight: turn.speaker === "student" ? 500 : 400 }}>
                            {turn.speaker === "student" ? initial.studentCode : initial.patientLabel}
                          </span>
                          <span>{turn.time}</span>
                        </div>
                        <p className="t-base">{turn.text}</p>
                      </li>
                    );
                  })}
                </ol>
              )
            ) : (
              <div style={{ display: "grid", gap: "var(--space-4)" }}>
                {(
                  [
                    ["problemSummary", "Problem summary"],
                    ["differential", "Differential"],
                    ["tests", "Tests"],
                    ["uncertainty", "Uncertainty"],
                  ] as const
                ).map(([field, label]) => {
                  const isHighlighted = selectedItem?.noteField === field;
                  return (
                    <div
                      key={field}
                      style={{
                        padding: "10px 14px",
                        borderLeft: isHighlighted
                          ? "2px solid var(--accent)"
                          : "2px solid transparent",
                        backgroundColor: isHighlighted ? "var(--accent-tint)" : "transparent",
                        transition: "background-color var(--dur-enter) var(--ease)",
                      }}
                    >
                      <h2 className="t-xs" style={{ marginBottom: "6px" }}>
                        {label}
                      </h2>
                      <p className="t-base" style={{ whiteSpace: "pre-line" }}>
                        {initial.note[field] || "Not provided."}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Right column — Skills list, Change controls, Comment, Release / Reject */}
          <aside className="review-aside">
            <h2 className="t-lg" style={{ marginBottom: "var(--space-3)" }}>
              Evidence review
            </h2>

            <ul style={{ listStyle: "none", padding: 0, margin: 0, borderTop: "1px solid var(--rule)" }}>
              {items.map((item) => {
                const isSelected = selectedItem?.id === item.id;
                const isEditing = editingId === item.id;
                return (
                  <li
                    key={item.id}
                    style={{
                      borderBottom: "1px solid var(--rule)",
                      backgroundColor: isSelected ? "var(--ink-hover)" : "transparent",
                      transition: "background-color var(--dur-hover) var(--ease)",
                    }}
                  >
                    <div
                      onClick={() => handleSelectItem(item)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          handleSelectItem(item);
                        }
                      }}
                      style={{
                        padding: "16px 12px",
                        cursor: "pointer",
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          alignItems: "baseline",
                          justifyContent: "space-between",
                          gap: "12px",
                          marginBottom: "4px",
                        }}
                      >
                        <ItemStatusLabel status={item.status} />
                        <div style={{ display: "inline-flex", alignItems: "center", gap: "16px" }}>
                          {!item.counts && <span className="t-xs">Practice only</span>}
                          {!isFinalized && (
                            <button
                              type="button"
                              className="text-link text-link-muted"
                              style={{ fontSize: "var(--text-xs)" }}
                              onClick={(e) => {
                                e.stopPropagation();
                                if (isEditing) setEditingId(null);
                                else openChange(item);
                              }}
                            >
                              {isEditing ? "Cancel" : "Change"}
                            </button>
                          )}
                        </div>
                      </div>

                      <p className="t-sm" style={{ fontWeight: 500, marginBottom: "4px" }}>
                        {item.label}
                      </p>
                      <p className="t-xs">{item.facultyReason || item.reason}</p>
                    </div>

                    {isEditing && !isFinalized && (
                      <div
                        className="soft-fade"
                        style={{
                          padding: "0 12px 16px",
                          display: "grid",
                          gap: "12px",
                        }}
                      >
                        <div style={{ display: "flex", gap: "16px" }}>
                          {(
                            [
                              ["met", "Met"],
                              ["partial", "Partial"],
                              ["not_found", "Not found"],
                            ] as const
                          ).map(([val, text]) => (
                            <label
                              key={val}
                              className="t-xs"
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "6px",
                                color: "var(--ink)",
                                cursor: "pointer",
                              }}
                            >
                              <input
                                type="radio"
                                name={`status-${item.id}`}
                                checked={editStatus === val}
                                onChange={() => setEditStatus(val)}
                              />
                              {text}
                            </label>
                          ))}
                        </div>

                        <input
                          type="text"
                          className="field"
                          value={editReason}
                          onChange={(e) => setEditReason(e.target.value)}
                          placeholder="Brief reason for this decision"
                          aria-label="Reason for change"
                        />

                        <div>
                          <button
                            type="button"
                            className="btn-primary"
                            style={{ height: "36px", padding: "0 16px" }}
                            onClick={() => saveChange(item.id)}
                          >
                            Save
                          </button>
                        </div>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>

            {/* Single comment box + Release / Reject */}
            <div style={{ marginTop: "var(--space-6)", display: "grid", gap: "var(--space-3)" }}>
              <label style={{ display: "block" }}>
                <span className="t-xs" style={{ display: "block", marginBottom: "8px" }}>
                  Comment for student
                </span>
                <textarea
                  rows={3}
                  className="field"
                  disabled={isFinalized}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Add a brief formative note for the student."
                />
              </label>

              {unresolvedCount > 0 && !isFinalized && (
                <p className="t-xs" style={{ color: "var(--amber)" }}>
                  Resolve {unresolvedCount === 1 ? "1 item" : `${unresolvedCount} items`} needing
                  review before releasing feedback.
                </p>
              )}

              {isFinalized ? (
                <p className="t-xs">
                  This encounter has been {status}.
                </p>
              ) : (
                <div style={{ display: "flex", alignItems: "center", gap: "var(--space-4)" }}>
                  <button
                    type="button"
                    className="btn-primary"
                    disabled={unresolvedCount > 0}
                    onClick={() => handleDecision("released")}
                  >
                    Release feedback
                  </button>
                  <button
                    type="button"
                    className="text-link text-link-muted"
                    onClick={() => handleDecision("rejected")}
                  >
                    Reject
                  </button>
                </div>
              )}
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}

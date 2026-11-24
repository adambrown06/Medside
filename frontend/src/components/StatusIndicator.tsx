export type ItemStatus = "met" | "partial" | "not_found" | "needs_review";
export type EncounterStatus = "needs_review" | "released" | "rejected";

const ITEM_META: Record<ItemStatus, { label: string; dotClass: string; color: string }> = {
  met: { label: "Met", dotClass: "status-dot-accent", color: "var(--ink)" },
  partial: { label: "Partial", dotClass: "status-dot-ink", color: "var(--ink)" },
  not_found: { label: "Not found", dotClass: "status-dot-muted", color: "var(--ink-muted)" },
  needs_review: { label: "Needs review", dotClass: "status-dot-amber", color: "var(--amber)" },
};

const ENCOUNTER_META: Record<EncounterStatus, { label: string; dotClass: string; color: string }> = {
  needs_review: { label: "Needs review", dotClass: "status-dot-amber", color: "var(--amber)" },
  released: { label: "Released", dotClass: "status-dot-accent", color: "var(--ink)" },
  rejected: { label: "Rejected", dotClass: "status-dot-muted", color: "var(--ink-muted)" },
};

export function ItemStatusLabel({ status }: { status: ItemStatus }) {
  const m = ITEM_META[status];
  return (
    <span
      className="t-xs"
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: "8px",
        color: m.color,
        fontWeight: status === "needs_review" ? 500 : 400,
      }}
    >
      <span className={`status-dot ${m.dotClass}`} aria-hidden="true" />
      {m.label}
    </span>
  );
}

export function EncounterStatusLabel({ status }: { status: EncounterStatus }) {
  const m = ENCOUNTER_META[status];
  return (
    <span
      className="t-xs"
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: "8px",
        color: m.color,
        fontWeight: status === "needs_review" ? 500 : 400,
      }}
    >
      <span className={`status-dot ${m.dotClass}`} aria-hidden="true" />
      {m.label}
    </span>
  );
}

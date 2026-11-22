"""Proves every credited quote really exists. Failures go to a human, never dropped."""

from app.core.models import Evidence, ItemResult, Note, RubricItem, Status, Turn

MIN_WORDS = 2


def _norm(text: str) -> str:
    return " ".join(text.replace("\u2019", "'").split()).casefold()


def _contains(source: str, quote: str) -> bool:
    """Whole-word match ignoring case, spacing and edge punctuation."""
    strip = ".,;:!?\"'()"
    s = " ".join(w.strip(strip) for w in _norm(source).split())
    q = " ".join(w.strip(strip) for w in _norm(quote).split())
    return bool(q) and f" {q} " in f" {s} "


def check(e: Evidence, item: RubricItem, turns: list[Turn], note: Note | None) -> str | None:
    """Return why the evidence is invalid, or None."""
    if item.source == "transcript":
        turn = next((t for t in turns if t.index == e.turn_index), None)
        if turn is None:
            return f"turn {e.turn_index} does not exist"
        if turn.speaker != "student":
            return f"turn {e.turn_index} was not spoken by the student"
        sources = [turn.text]
    else:
        if note is None or e.note_field not in Note.model_fields:
            return f"note field {e.note_field} does not exist"
        value = getattr(note, e.note_field)
        sources = value if isinstance(value, list) else [value]

    if not any(_contains(s, e.quote) for s in sources):
        return "quote not found at the cited location"
    if len(e.quote.split()) < MIN_WORDS and _norm(e.quote) not in map(_norm, sources):
        return "quote is too short to be evidence"
    return None


def validate(
    items: list[RubricItem], results: list[ItemResult], turns: list[Turn], note: Note | None
) -> list[ItemResult]:
    """Return exactly one result per item, in rubric order."""
    out = []
    for item in items:
        found = [r for r in results if r.item_id == item.id]
        if len(found) != 1:
            out.append(
                ItemResult(
                    item_id=item.id,
                    status=Status.FLAGGED,
                    flag_reason=f"scorer returned {len(found)} results",
                )
            )
            continue
        result = found[0]
        if result.status is Status.NOT_FOUND:
            out.append(result.model_copy(update={"evidence": []}))
            continue
        problems = [p for e in result.evidence if (p := check(e, item, turns, note))]
        if not result.evidence:
            problems = ["credited without evidence"]
        if problems:
            result = result.model_copy(
                update={"status": Status.FLAGGED, "flag_reason": "; ".join(problems)}
            )
        out.append(result)
    return out

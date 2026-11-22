"""Deterministic checks. Same transcript, same answer."""

import re
from collections.abc import Callable

from app.core.models import Evidence, ItemResult, RubricItem, Status, Turn

OPEN = re.compile(
    r"\b(what brings you|what brought you|tell me|describe|how can i help|what('s| is) going on)\b",
    re.I,
)
AGENDA = re.compile(r"\b(anything else|any other (concerns|questions|symptoms))\b", re.I)


def open_first(turns: list[Turn]) -> Turn | None:
    """Student's first question or prompt is open-ended."""
    for t in turns:
        if t.speaker == "student" and (OPEN.search(t.text) or "?" in t.text):
            return t if OPEN.search(t.text) else None
    return None


def agenda_check(turns: list[Turn]) -> Turn | None:
    return next((t for t in turns if t.speaker == "student" and AGENDA.search(t.text)), None)


RULES: dict[str, Callable[[list[Turn]], Turn | None]] = {
    "open_first": open_first,
    "agenda_check": agenda_check,
}


def apply_rule(item: RubricItem, turns: list[Turn]) -> ItemResult:
    turn = RULES[item.rule](turns)
    if turn is None:
        return ItemResult(item_id=item.id, status=Status.NOT_FOUND, rationale="rule")
    return ItemResult(
        item_id=item.id,
        status=Status.MET,
        evidence=[Evidence(quote=turn.text, turn_index=turn.index)],
        rationale="rule",
    )

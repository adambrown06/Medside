from typing import Protocol

from app.core.models import AISummaryDraft, Case, ItemResult, Note, RubricItem, Strict, Turn


class ScoringInput(Strict):
    case: Case
    items: list[RubricItem]
    turns: list[Turn]
    note: Note | None


class ScorerOutput(Strict):
    results: list[ItemResult]
    scorer: str
    prompt_hash: str
    draft: AISummaryDraft | None = None


class Scorer(Protocol):
    """Finds evidence only. Never calculates a score."""

    def score(self, data: ScoringInput) -> ScorerOutput: ...

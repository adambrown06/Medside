from app.core.models import ItemResult, Status

from .base import ScorerOutput, ScoringInput


class FakeScorer:
    """Returns scripted results; anything unscripted is not_found."""

    def __init__(self, scripted: list[ItemResult] | None = None):
        self.scripted = {r.item_id: r for r in scripted or []}

    def score(self, data: ScoringInput) -> ScorerOutput:
        return ScorerOutput(
            results=[
                self.scripted.get(i.id, ItemResult(item_id=i.id, status=Status.NOT_FOUND))
                for i in data.items
            ],
            scorer="fake",
            prompt_hash="none",
        )

"""Faculty have the final say. AI results are kept unchanged beside their edits."""

from app.core.errors import AppError, Conflict
from app.core.models import Encounter, ReviewDecision, Scorecard, State, Status
from app.core.store import Store
from app.encounters.service import move
from app.scoring.engine import calculate


def apply_edits(enc: Encounter, decision: ReviewDecision) -> Scorecard:
    edits = {e.item_id: e for e in decision.edits}
    card = enc.ai_scorecard
    if len(edits) != len(decision.edits):
        raise AppError("duplicate edits")
    if unknown := set(edits) - {r.item_id for r in card.results}:
        raise AppError(f"unknown items: {sorted(unknown)}")
    results = []
    for r in card.results:
        if edit := edits.get(r.item_id):
            # Unverified quotes and the AI's rationale must not reach students.
            r = r.model_copy(
                update={
                    "status": edit.status,
                    "rationale": f"Faculty: {edit.reason}",
                    "evidence": [] if r.status is Status.FLAGGED else r.evidence,
                    "flag_reason": None,
                }
            )
        results.append(r)
    return card.model_copy(update={"results": results, "domains": calculate(enc.rubrics, results)})


class ReviewService:
    def __init__(self, store: Store):
        self.store = store

    def decide(self, encounter_id: str, decision: ReviewDecision) -> Encounter:
        enc = self.store.get(encounter_id)
        if enc.state is not State.IN_REVIEW:
            raise Conflict("not in review")
        final = apply_edits(enc, decision)
        if decision.action == "release":
            unresolved = [r.item_id for r in final.results if r.status is Status.FLAGGED]
            if unresolved:
                raise Conflict(f"resolve flagged items first: {unresolved}")
            enc.final_scorecard = final
            move(enc, State.RELEASED)
        else:
            move(enc, State.REJECTED)
        enc.review = decision
        self.store.save(enc, "faculty", enc.state, decision.model_dump(mode="json"))
        return enc

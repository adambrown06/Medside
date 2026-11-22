"""AI finds evidence -> code verifies it -> code calculates the score."""

from app.cases.library import content_hash
from app.core.models import (
    Case,
    DomainScore,
    ItemResult,
    Note,
    Provenance,
    Rubric,
    Scorecard,
    Status,
    Turn,
)

from .base import Scorer, ScoringInput
from .rules import apply_rule
from .validator import validate

POINTS = {Status.MET: 1.0, Status.PARTIAL: 0.5, Status.NOT_FOUND: 0.0, Status.FLAGGED: 0.0}


def calculate(rubrics: list[Rubric], results: list[ItemResult]) -> list[DomainScore]:
    """Only approved rubric items students were taught count toward a score."""
    by_id = {r.item_id: r for r in results}
    scores: dict[str, DomainScore] = {}
    for rubric in rubrics:
        for item in rubric.items:
            s = scores.setdefault(
                item.domain, DomainScore(domain=item.domain, earned=0, possible=0)
            )
            s.low_confidence |= item.low_confidence
            if rubric.status == "approved" and item.taught_in:
                s.possible += 1
                s.earned += POINTS[by_id[item.id].status]
    return list(scores.values())


def run(
    scorer: Scorer, case: Case, rubrics: list[Rubric], turns: list[Turn], note: Note | None
) -> Scorecard:
    items = [i for r in rubrics for i in r.items]
    ai_items = [i for i in items if not i.rule]
    output = scorer.score(ScoringInput(case=case, items=ai_items, turns=turns, note=note))
    rule_results = [apply_rule(i, turns) for i in items if i.rule]
    ai_ids = {i.id for i in ai_items}
    ai_results = [r for r in output.results if r.item_id in ai_ids]
    results = validate(items, ai_results + rule_results, turns, note)
    return Scorecard(
        results=results,
        domains=calculate(rubrics, results),
        provenance=Provenance(
            scorer=output.scorer,
            prompt_hash=output.prompt_hash,
            case_hash=content_hash(case),
            rubric_hashes={r.id: content_hash(r) for r in rubrics},
        ),
        ai_draft=output.draft,
    )

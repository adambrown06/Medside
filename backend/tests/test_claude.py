from types import SimpleNamespace

import pytest

from app.core.models import Status
from app.scoring.base import ScoringInput
from app.scoring.claude import ClaudeScorer, ScoringFailed, _Output


def client(stop="end_turn", parsed=None):
    calls = []

    def parse(**kw):
        calls.append(kw)
        return SimpleNamespace(stop_reason=stop, parsed_output=parsed, model="m")

    return SimpleNamespace(messages=SimpleNamespace(parse=parse), calls=calls)


def data(library, sample):
    case = library.case(sample.case_id)
    items = [i for r in library.rubrics_for(case) for i in r.items if not i.rule]
    return ScoringInput(case=case, items=items, turns=sample.turns, note=sample.note)


def test_maps_output_and_avoids_removed_parameters(library, sample):
    parsed = _Output.model_validate(
        {
            "results": [
                {"item_id": "q-onset", "status": "not_found", "evidence": [], "rationale": "r"}
            ]
        }
    )
    c = client(parsed=parsed)
    out = ClaudeScorer("m", c).score(data(library, sample))
    assert out.results[0].status is Status.NOT_FOUND
    assert not {"temperature", "top_p", "top_k"} & set(c.calls[0])


@pytest.mark.parametrize("stop", ["refusal", "max_tokens"])
def test_incomplete_answer_fails_instead_of_scoring(library, sample, stop):
    with pytest.raises(ScoringFailed):
        ClaudeScorer("m", client(stop)).score(data(library, sample))

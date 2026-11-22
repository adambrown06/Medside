import pytest

from app.core.models import Evidence, ItemResult, Status
from app.scoring import engine
from app.scoring.base import ScorerOutput
from app.scoring.fake import FakeScorer

CASE = "chest-pain-58m"


def run(library, sample, results):
    case = library.case(CASE)
    return engine.run(
        FakeScorer(results), case, library.rubrics_for(case), sample.turns, sample.note
    )


def result(card, item_id):
    return next(r for r in card.results if r.item_id == item_id)


def credit(item_id, quote="", **where):
    return ItemResult(item_id=item_id, status=Status.MET, evidence=[Evidence(quote=quote, **where)])


def test_sample_is_fully_verified(library, sample):
    card = run(library, sample, sample.results)
    assert not [r for r in card.results if r.status is Status.FLAGGED]
    assert result(card, "q-radiation").status is Status.NOT_FOUND
    assert result(card, "c-open").status is Status.MET


@pytest.mark.parametrize(
    "bad",
    [
        credit("q-onset", "Does the pain spread to your arm?", turn_index=2),  # invented
        credit("q-onset", "Do you smoke", turn_index=2),  # real words, wrong turn
        credit("q-onset", "Mostly when I climb the stairs", turn_index=3),  # patient's words
        credit("q-onset", "does anything bring it on", turn_index=99),
        credit("q-onset", "does anything bring it on", turn_index=-1),
        credit("q-onset", "does anything bring it on", note_field="tests"),
        credit("q-onset", "it", turn_index=2),  # trivially short
        credit("q-onset", "", turn_index=2),
        credit("q-onset", "...", turn_index=2),
        credit("q-onset", "oes anything bring it o", turn_index=2),  # partial words
        credit("r-tests", "Chest CT", note_field="tests"),
        credit("r-tests", "ECG", note_field="model_config"),
        ItemResult(item_id="q-onset", status=Status.MET),  # no evidence
    ],
)
def test_bad_evidence_is_flagged(library, sample, bad):
    card = run(library, sample, [bad])
    assert result(card, bad.item_id).status is Status.FLAGGED


def test_one_fake_quote_spoils_a_result_with_a_real_one(library, sample):
    bad = credit("q-onset", "does anything bring it on", turn_index=2)
    bad.evidence.append(Evidence(quote="made up words", turn_index=2))
    assert result(run(library, sample, [bad]), "q-onset").status is Status.FLAGGED


def test_missing_duplicate_and_unknown_results(library, sample):
    dup = ItemResult(item_id="q-onset", status=Status.NOT_FOUND)

    class Sloppy:
        def score(self, data):
            extra = ItemResult(item_id="invented", status=Status.NOT_FOUND)
            return ScorerOutput(results=[dup, dup, extra], scorer="x", prompt_hash="x")

    case = library.case(CASE)
    card = engine.run(Sloppy(), case, library.rubrics_for(case), sample.turns, sample.note)
    assert result(card, "q-onset").status is Status.FLAGGED
    assert result(card, "q-risk").status is Status.FLAGGED
    assert "invented" not in {r.item_id for r in card.results}


def test_untaught_or_unapproved_items_never_count(library, sample):
    assert all(d.possible == 0 for d in run(library, sample, sample.results).domains)


def test_only_taught_items_in_approved_rubrics_count(library, sample):
    rubric = library.rubrics["questioning"].model_copy(deep=True)
    rubric.status, rubric.approved_by = "approved", "test"
    rubric.items[0].taught_in = "Course 1"  # met
    rubric.items[1].taught_in = "Course 1"  # not found
    domain = engine.calculate([rubric], run(library, sample, sample.results).results)[0]
    assert (domain.earned, domain.possible) == (1.0, 2)


def test_rules_are_reproducible(library, sample):
    a, b = (run(library, sample, sample.results) for _ in range(2))
    assert a.results == b.results

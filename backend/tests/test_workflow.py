from fastapi.testclient import TestClient

from app.api import create_app
from app.cases.library import persona
from app.core.models import Evidence, ItemResult, Status
from app.scoring.fake import FakeScorer


def test_full_flow_and_review_gate(flow):
    assert flow.to_review() == "in_review"
    assert flow.student("GET", "/feedback").status_code == 404
    assert flow.review(comment="Good").json()["state"] == "released"
    body = flow.student("GET", "/feedback").json()
    assert body["comment"] == "Good" and body["scorecard"]["results"]


def test_rejected_feedback_stays_hidden(flow):
    flow.to_review()
    assert flow.review(action="reject").json()["state"] == "rejected"
    assert flow.student("GET", "/feedback").status_code == 404


def test_access_control(client, flow):
    assert client.get("/faculty/cases").status_code == 403
    assert client.get("/faculty/cases", headers=flow.stu).status_code == 403
    bad = {"X-Student-Code": "wrong"}
    assert client.get(f"/student/{flow.id}", headers=bad).status_code == 403
    other = client.post(
        "/faculty/encounters", json={"case_id": "chest-pain-58m"}, headers=flow.fac
    ).json()
    assert client.get(f"/student/{other['id']}", headers=flow.stu).status_code == 403


def test_student_never_sees_case_answers(flow):
    text = flow.student("GET").text.lower()
    for secret in ("coronary", "radiation", "sweating", "troponin", "father"):
        assert secret not in text


def test_student_cases_catalog_hides_keys_and_secrets(client):
    r = client.get("/student/cases")
    assert r.status_code == 200
    body = r.json()
    assert len(body) >= 3
    text = r.text.lower()
    secrets = ("coronary", "adenocarcinoma", "embolism", "never_volunteer", "wedding", "burden")
    for secret in secrets:
        assert secret not in text


def test_voice_vendor_never_gets_the_key(library):
    sent = persona(library.case("chest-pain-58m")).model_dump_json().lower()
    assert "coronary" not in sent and "differential" not in sent and "rubric" not in sent


def test_steps_cannot_be_skipped_or_repeated(flow):
    assert flow.student("POST", "/end").status_code == 409
    assert flow.review().status_code == 409
    flow.to_review()
    assert flow.student("POST", "/end").status_code == 409
    assert flow.review().status_code == 200
    assert flow.review().status_code == 409


def test_practice_consent_required(flow):
    r = flow.student("POST", "/start", json={"version": "t1", "practice": False})
    assert r.status_code == 403


def test_human_sessions_locked_by_default(client, flow):
    r = client.post(
        "/faculty/encounters",
        json={"case_id": "chest-pain-58m", "origin": "human"},
        headers=flow.fac,
    )
    assert r.status_code == 403


def test_human_sessions_need_approved_content(settings, flow):
    app = create_app(settings.model_copy(update={"allow_human_sessions": True}))
    r = TestClient(app).post(
        "/faculty/encounters",
        json={"case_id": "chest-pain-58m", "origin": "human"},
        headers=flow.fac,
    )
    assert r.status_code == 403


def with_scorer(settings, sample, scorer):
    from tests.conftest import Flow

    return Flow(TestClient(create_app(settings, scorer=scorer)), sample)


def test_flagged_items_block_release_until_faculty_decide(settings, sample):
    fake = ItemResult(
        item_id="q-risk",
        status=Status.MET,
        evidence=[Evidence(quote="totally invented quote", turn_index=0)],
    )
    flow = with_scorer(settings, sample, FakeScorer([fake]))
    flow.to_review()
    assert flow.review().status_code == 409
    edit = {"item_id": "q-risk", "status": "met", "reason": "Asked at turn 6"}
    assert flow.review(edits=[edit]).status_code == 200
    assert "totally invented" not in flow.student("GET", "/feedback").text
    detail = flow.client.get(f"/faculty/encounters/{flow.id}", headers=flow.fac).json()
    assert "totally invented" in str(detail["encounter"]["ai_scorecard"])  # original kept


def test_unknown_edit_rejected(flow):
    flow.to_review()
    edit = {"item_id": "nope", "status": "met", "reason": "x"}
    assert flow.review(edits=[edit]).status_code == 400


def test_scoring_failure_is_retryable(settings, sample):
    class Flaky:
        calls = 0

        def score(self, data):
            self.calls += 1
            if self.calls == 1:
                raise RuntimeError("vendor down")
            return FakeScorer().score(data)

    flow = with_scorer(settings, sample, Flaky())
    assert flow.to_review() == "failed"
    r = flow.client.post(f"/faculty/encounters/{flow.id}/rescore", headers=flow.fac)
    assert r.json()["state"] == "in_review"


def test_export_requires_consent_release_and_deidentification(flow):
    flow.to_review(research=True)
    assert flow.export().json() == []
    flow.review(deidentified_confirmed=False)
    assert flow.export().json() == []


def test_no_research_consent_means_no_export(flow):
    flow.to_review()
    flow.review(deidentified_confirmed=True)
    assert flow.export().json() == []


def test_export_has_no_identifiers_and_respects_withdrawal(flow):
    flow.to_review(research=True, licensing=True)
    flow.review(deidentified_confirmed=True)
    [record] = flow.export().json()
    assert flow.id not in str(record) and "student_code_hash" not in str(record)
    assert flow.export("licensing").status_code == 403
    assert flow.student("POST", "/withdraw/research").status_code == 200
    assert flow.export().json() == []

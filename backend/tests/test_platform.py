from fastapi.testclient import TestClient

from app.api import create_app
from app.core.models import Turn
from app.scoring.fake import FakeScorer
from app.voice.fake import FakeVoice


class AudioFakeVoice(FakeVoice):
    def __init__(self, transcripts):
        super().__init__(transcripts)
        self.purged: list[str] = []

    def get_audio(self, session_id: str) -> bytes:
        return b"FAKE_MP3_AUDIO_" + session_id.encode()

    def purge_conversation(self, session_id: str) -> None:
        self.purged.append(session_id)


def test_signed_session_auth_and_end_to_end_persistence(settings, sample):
    voice = AudioFakeVoice({"chest-pain-58m": sample.turns})
    app = create_app(
        settings.model_copy(update={"rate_limit_per_min": 0}),
        voice=voice,
        scorer=FakeScorer(),
    )
    client = TestClient(app)

    # 1. Bad faculty code rejected
    bad = client.post(
        "/auth/faculty", json={"faculty_id": "Dr. Vance", "faculty_code": "wrong-code"}
    )
    assert bad.status_code == 403

    # 2. Valid faculty + student tokens issued
    fac_tok = client.post(
        "/auth/faculty", json={"faculty_id": "Dr. Vance, MD", "faculty_code": settings.faculty_code}
    ).json()["token"]
    stu_tok = client.post(
        "/auth/student", json={"student_id": "STU-555", "cohort": "MS2-FALL"}
    ).json()["token"]
    fac_hdr = {"Authorization": f"Bearer {fac_tok}"}
    stu_hdr = {"Authorization": f"Bearer {stu_tok}"}

    # 3. Faculty creates a custom case -> persists to DB -> key stays hidden from /student/cases
    custom_case = {
        "id": "rlq-pain-29m",
        "version": 1,
        "title": "Right lower quadrant pain",
        "status": "draft",
        "patient": {
            "name": "David Chen",
            "age": 29,
            "sex": "male",
            "opening_line": "My stomach has been hurting on the lower right side since yesterday.",
            "personality": "Composed",
        },
        "history": {
            "volunteered": ["24 hours of RLQ pain"],
            "on_request": ["Mild fever"],
            "never_volunteer": ["Worried about missing work"],
            "emotional_cues": [],
        },
        "key": {
            "diagnosis": "Acute appendicitis",
            "expected_differential": ["Acute appendicitis", "Mesenteric adenitis"],
            "red_flags": ["Rebound tenderness"],
        },
        "rubric_ids": ["questioning", "reasoning", "communication"],
    }
    r_case = client.post("/faculty/cases", json=custom_case, headers=fac_hdr)
    assert r_case.status_code == 201

    stu_cases = client.get("/student/cases")
    assert any(c["id"] == "rlq-pain-29m" for c in stu_cases.json())
    assert "appendicitis" not in stu_cases.text.lower()

    # 4. Student submits encounter -> appears in ungraded faculty queue
    turns = [
        Turn(index=0, speaker="student", text="What brings you in?", start_s=0.0).model_dump(),
        Turn(index=1, speaker="patient", text="RLQ stomach hurts.", start_s=5.0).model_dump(),
    ]
    submit = client.post(
        "/student/encounters/submit",
        json={
            "case_id": "rlq-pain-29m",
            "consent": {"version": "v1", "practice": True},
            "turns": turns,
            "note": {
                "problem_representation": "29M with 24h RLQ pain.",
                "differential": ["Acute appendicitis"],
                "tests": ["CBC", "RLQ ultrasound"],
                "uncertainty": "Need physical exam.",
            },
            "voice_session_id": "conv_live_123",
        },
        headers=stu_hdr,
    )
    assert submit.status_code == 201
    enc_id = submit.json()["id"]

    # Student sees it as awaiting review (no feedback leaked yet)
    mine_before = client.get("/student/my-encounters", headers=stu_hdr).json()
    assert len(mine_before) == 1
    assert mine_before[0]["state"] == "in_review"
    assert "review" not in mine_before[0]

    # Faculty sees it in ungraded queue
    q = client.get("/faculty/encounters?state=in_review", headers=fac_hdr).json()
    assert any(row["id"] == enc_id and row["student_id"] == "STU-555" for row in q)

    # 5. Live audio playback & purge
    audio_resp = client.get(f"/faculty/encounters/{enc_id}/audio", headers=fac_hdr)
    assert audio_resp.status_code == 200
    assert audio_resp.content == b"FAKE_MP3_AUDIO_conv_live_123"

    purge_resp = client.delete(f"/faculty/encounters/{enc_id}/audio", headers=fac_hdr)
    assert purge_resp.status_code == 200
    assert voice.purged == ["conv_live_123"]
    assert client.get(f"/faculty/encounters/{enc_id}/audio", headers=fac_hdr).status_code == 404

    # 6. Faculty releases with reviewer ID, pin, and note comment -> disappears from ungraded queue
    rel = client.post(
        f"/faculty/encounters/{enc_id}/review",
        json={
            "action": "release",
            "comment": "Clear reasoning.",
            "final_band": "Proficient",
            "transcript_pins": [
                {
                    "id": "p1",
                    "turn_index": 0,
                    "time_sec": 0.0,
                    "tag": "Strength",
                    "note": "Good open.",
                }
            ],
            "note_feedback": [
                {
                    "section": "differential",
                    "tag": "Strong Differential",
                    "comment": "Right top dx.",
                }
            ],
        },
        headers=fac_hdr,
    )
    assert rel.status_code == 200

    q_after = client.get("/faculty/encounters?state=in_review", headers=fac_hdr).json()
    assert all(row["id"] != enc_id for row in q_after)

    # Student now sees released feedback attributed to Dr. Vance, MD
    mine_after = client.get("/student/my-encounters", headers=stu_hdr).json()
    assert mine_after[0]["state"] == "released"
    assert mine_after[0]["review"]["reviewed_by"] == "Dr. Vance, MD"
    assert mine_after[0]["review"]["note_feedback"][0]["section"] == "differential"


def test_rate_limiter_enforces_limit(settings):
    app = create_app(settings.model_copy(update={"rate_limit_per_min": 3}))
    client = TestClient(app)
    assert client.get("/health").status_code == 200
    assert client.get("/health").status_code == 200
    assert client.get("/health").status_code == 200
    assert client.get("/health").status_code == 429

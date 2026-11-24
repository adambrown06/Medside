"""HTTP layer: authenticate, call a service, return a view. No business logic."""

import hmac
import secrets
import uuid
from typing import Annotated

from fastapi import Depends, FastAPI, Header, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

from app.cases.library import Library, persona
from app.core.auth import issue_token, verify_token
from app.core.config import ROOT, Settings
from app.core.errors import AppError, Forbidden, NotFound
from app.core.models import (
    Case,
    Consent,
    Encounter,
    Note,
    Origin,
    Persona,
    ReviewDecision,
    State,
    Status,
    Strict,
    Turn,
    now,
)
from app.core.ratelimit import RateLimitMiddleware
from app.core.store import Store
from app.encounters.service import EncounterService, hash_code
from app.fixtures import load_all
from app.research.service import Purpose, ResearchService
from app.review.service import ReviewService
from app.scoring.base import Scorer
from app.scoring.fake import FakeScorer
from app.voice.base import VoiceProvider
from app.voice.fake import FakeVoice


class NewEncounter(Strict):
    case_id: str
    origin: Origin = Origin.TEAM_TEST


class ConsentChoice(Strict):
    version: str
    practice: bool
    research: bool = False
    licensing: bool = False


class VoiceSessionRequest(Strict):
    case_id: str
    consent: ConsentChoice
    custom_persona: Persona | None = None


class StudentAuthRequest(Strict):
    student_id: str
    cohort: str = ""


class FacultyAuthRequest(Strict):
    faculty_id: str
    faculty_code: str


class StudentSubmitRequest(Strict):
    case_id: str
    consent: ConsentChoice
    turns: list[Turn]
    note: Note
    voice_session_id: str | None = None


class ParseScriptRequest(Strict):
    script: str


class ParsedCaseDraft(Strict):
    title: str = "Clinical encounter"
    encounter_type: str = "diagnostic"
    specialty: str = "Internal Medicine"
    setting: str = "Outpatient Clinic"
    duration_min: int = 8
    patient_name: str = "Alex Rivera"
    patient_age: int = 50
    patient_sex: str = "Female"
    chief_complaint: str = ""
    opening_line: str = ""
    intake_note: str = ""
    medications: str = ""
    allergies: str = "NKDA"
    pre_visit_result: str = ""
    primary_diagnosis: str = ""
    red_flags: str = ""


def build_scorer(settings: Settings) -> Scorer:
    if settings.scorer == "claude":
        from app.scoring.claude import ClaudeScorer

        return ClaudeScorer(settings.scorer_model)
    if settings.scorer == "fake":
        fixtures = load_all(settings.content_dir).values()
        return FakeScorer([r for f in fixtures for r in f.results])
    raise ValueError(f"unknown scorer {settings.scorer}")


def build_voice(settings: Settings) -> VoiceProvider:
    if settings.voice == "elevenlabs":
        from app.voice.elevenlabs import ElevenLabsVoice

        return ElevenLabsVoice(
            api_key=settings.elevenlabs_api_key,
            voice_id=settings.elevenlabs_voice_id,
            llm=settings.elevenlabs_llm,
            record_audio=settings.voice_record_audio,
            retention_days=settings.voice_retention_days,
        )
    if settings.voice == "fake":
        return FakeVoice({k: f.turns for k, f in load_all(settings.content_dir).items()})
    raise ValueError(f"unknown voice provider {settings.voice}")


def create_app(
    settings: Settings | None = None,
    voice: VoiceProvider | None = None,
    scorer: Scorer | None = None,
) -> FastAPI:
    settings = settings or Settings()
    if not settings.faculty_code:
        raise RuntimeError("set FACULTY_CODE")
    store = Store(settings.database_url)
    library = Library(settings.content_dir)
    for saved_case in store.all_cases():
        library.cases[saved_case.id] = saved_case

    if voice is None:
        voice = build_voice(settings)
    encounters = EncounterService(
        store, library, voice, scorer or build_scorer(settings), settings.allow_human_sessions
    )
    review = ReviewService(store)
    research = ResearchService(store, settings.licensing_export_enabled)
    secret = settings.signing_secret()

    app = FastAPI(title="Medside Clinical Reasoning Simulator")
    app.add_middleware(RateLimitMiddleware, requests_per_minute=settings.rate_limit_per_min)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.allowed_origins(),
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.exception_handler(AppError)
    def handle(_: Request, exc: AppError):
        return JSONResponse({"detail": str(exc)}, status_code=exc.status)

    def _bearer(authorization: str) -> str:
        if authorization.lower().startswith("bearer "):
            return authorization[7:].strip()
        return ""

    def faculty_actor(
        x_faculty_code: Annotated[str, Header()] = "",
        authorization: Annotated[str, Header()] = "",
    ) -> str:
        if token := _bearer(authorization):
            payload = verify_token(secret, token, "faculty")
            return str(payload.get("sub") or "faculty")
        if x_faculty_code and hmac.compare_digest(
            x_faculty_code.encode(), settings.faculty_code.encode()
        ):
            return "faculty"
        raise Forbidden("faculty only")

    def student_session(authorization: Annotated[str, Header()] = "") -> dict:
        token = _bearer(authorization)
        if not token:
            raise Forbidden("student session required")
        return verify_token(secret, token, "student")

    def student(encounter_id: str, x_student_code: Annotated[str, Header()] = "") -> Encounter:
        return encounters.for_student(encounter_id, x_student_code)

    Faculty = Depends(faculty_actor)
    FacultyActor = Annotated[str, Depends(faculty_actor)]
    StudentAuth = Annotated[dict, Depends(student_session)]
    Student = Annotated[Encounter, Depends(student)]

    # --- health & auth ---

    @app.get("/health")
    def health():
        return {"status": "ok", "cases": len(library.cases)}

    @app.post("/auth/student")
    def auth_student(body: StudentAuthRequest):
        sid = body.student_id.strip()
        if not sid:
            raise Forbidden("student_id is required")
        cohort = body.cohort.strip() or "UNASSIGNED"
        token = issue_token(secret, role="student", sub=sid, cohort=cohort)
        return {"token": token, "student_id": sid, "cohort": cohort}

    @app.post("/auth/faculty")
    def auth_faculty(body: FacultyAuthRequest):
        fid = body.faculty_id.strip()
        if not fid or not hmac.compare_digest(
            body.faculty_code.encode(), settings.faculty_code.encode()
        ):
            raise Forbidden("invalid faculty credentials")
        token = issue_token(secret, role="faculty", sub=fid)
        return {"token": token, "faculty_id": fid}

    # --- student ---

    @app.get("/student/cases")
    def student_cases():
        """Public door-sheet catalog for the Student Portal. Never exposes Case.key or history."""
        return [
            {
                "id": c.id,
                "title": c.title,
                "status": c.status,
                "patient": {
                    "name": c.patient.name,
                    "age": c.patient.age,
                    "sex": c.patient.sex,
                    "opening_line": c.patient.opening_line,
                    "personality": c.patient.personality,
                    "voice_id": c.patient.voice_id,
                },
                "chart": c.chart,
                "expectations": [
                    {
                        "domain": i.domain,
                        "text": i.student_text,
                        "counts": bool(r.status == "approved" and i.taught_in),
                    }
                    for r in library.rubrics_for(c)
                    for i in r.items
                ],
            }
            for c in library.cases.values()
        ]

    @app.post("/student/voice-session")
    def student_voice_session(body: VoiceSessionRequest):
        """Issue a short-lived signed URL for a live voice session using Persona only."""
        if not body.consent.practice:
            raise Forbidden("practice consent is required to start")
        if body.case_id in library.cases:
            p = persona(library.case(body.case_id))
        elif body.custom_persona is not None:
            p = body.custom_persona
        else:
            p = persona(library.case("chest-pain-58m"))
        session = voice.start(p)
        return {"session_id": session.session_id, "signed_url": session.token}

    @app.post("/student/encounters/submit", status_code=201)
    def submit_student_encounter(body: StudentSubmitRequest, auth: StudentAuth):
        """Persist a completed student encounter and run AI pre-grading into the faculty queue."""
        if not body.consent.practice:
            raise Forbidden("practice consent is required")
        case = (
            library.case(body.case_id)
            if body.case_id in library.cases
            else library.case("chest-pain-58m")
        )
        rubrics = library.rubrics_for(case)
        enc = Encounter(
            id=uuid.uuid4().hex[:12],
            case=case,
            rubrics=rubrics,
            origin=Origin.TEAM_TEST,
            state=State.NOTE_PENDING,
            student_code_hash=hash_code(secrets.token_urlsafe(16)),
            student_id=str(auth["sub"]),
            cohort=str(auth.get("cohort") or ""),
            consent=Consent(**body.consent.model_dump()),
            voice_session_id=body.voice_session_id,
            turns=body.turns,
            note=body.note,
        )
        store.save(enc, f"student:{enc.student_id}", "submitted", {"turns": len(body.turns)})
        encounters.score(enc, actor=f"student:{enc.student_id}")
        return {"id": enc.id, "state": enc.state}

    @app.get("/student/my-encounters")
    def my_encounters(auth: StudentAuth):
        """List encounters for the signed-in student; reveal feedback ONLY after faculty release."""
        sid = str(auth["sub"]).lower()
        out = []
        for e in store.all():
            if e.student_id.lower() != sid:
                continue
            p = e.case.patient
            item: dict = {
                "id": e.id,
                "case_id": e.case.id,
                "case_title": e.case.title,
                "patient": f"{p.name}, {p.age}{p.sex[0].upper()}",
                "state": e.state,
                "created_at": e.created_at.isoformat(),
                "turns": [t.model_dump() for t in e.turns],
                "note": e.note.model_dump() if e.note else None,
            }
            if e.state is State.RELEASED and e.review and e.final_scorecard:
                item["review"] = e.review.model_dump(mode="json")
                item["scorecard"] = e.final_scorecard.model_dump(mode="json")
            out.append(item)
        return sorted(out, key=lambda x: x["created_at"], reverse=True)

    @app.get("/student/{encounter_id}")
    def student_view(enc: Student):
        """Expected behaviors are visible beforehand. Case answers never are."""
        return {
            "state": enc.state,
            "scenario": enc.case.title,
            "expectations": [
                {
                    "domain": i.domain,
                    "text": i.student_text,
                    "counts": bool(r.status == "approved" and i.taught_in),
                }
                for r in enc.rubrics
                for i in r.items
            ],
        }

    @app.post("/student/{encounter_id}/start")
    def start(enc: Student, choice: ConsentChoice):
        return {"token": encounters.start(enc, Consent(**choice.model_dump())).token}

    @app.post("/student/{encounter_id}/end")
    def end(enc: Student):
        encounters.end_call(enc)
        return {"state": enc.state}

    @app.post("/student/{encounter_id}/note")
    def note(enc: Student, body: Note):
        encounters.submit_note(enc, body)
        return {"state": enc.state}

    @app.get("/student/{encounter_id}/feedback")
    def feedback(enc: Student):
        if enc.state is not State.RELEASED:
            raise NotFound("feedback has not been released")
        return {"scorecard": enc.final_scorecard, "comment": enc.review.comment}

    @app.post("/student/{encounter_id}/withdraw/{purpose}")
    def withdraw(enc: Student, purpose: Purpose):
        research.withdraw(enc, purpose)
        return {"withdrawn": purpose}

    # --- faculty ---

    @app.get("/faculty/cases", dependencies=[Faculty])
    def cases():
        return [
            {
                "id": c.id,
                "title": c.title,
                "status": c.status,
                "patient": c.patient.model_dump(),
                "key": c.key.model_dump(),
                "chart": c.chart,
            }
            for c in library.cases.values()
        ]

    @app.post("/faculty/cases/parse-script", dependencies=[Faculty])
    def parse_case_script(body: ParseScriptRequest):
        """Extract structured Door Sheet, Voice Persona, and isolated Scorer Key from a script."""
        text = body.script.strip()
        if not text:
            raise AppError("script text is empty")
        try:
            import os

            if os.getenv("ANTHROPIC_API_KEY"):
                import anthropic

                client = anthropic.Anthropic()
                resp = client.messages.parse(
                    model=settings.scorer_model,
                    max_tokens=2048,
                    system=(
                        "Extract structured OSCE case fields from the provided faculty script. "
                        "Set encounter_type to 'difficult_news' if delivering bad news/biopsy/"
                        "prognosis, otherwise 'diagnostic'. Keep patient_sex 'Male' or 'Female'. "
                        "Put comma-separated lists in medications and red_flags."
                    ),
                    output_format=ParsedCaseDraft,
                    messages=[{"role": "user", "content": text}],
                )
                if resp.parsed_output is not None:
                    return resp.parsed_output.model_dump()
        except Exception:
            pass

        # Deterministic offline fallback parser
        first_line = text.splitlines()[0][:80].strip("# ").strip()
        is_dn = any(k in text.lower() for k in ("bad news", "difficult news", "biopsy", "cancer"))
        return ParsedCaseDraft(
            title=first_line or "Uploaded Clinical Case",
            encounter_type="difficult_news" if is_dn else "diagnostic",
            chief_complaint=text[:180],
            intake_note="Parsed from uploaded script — review before publishing.",
        ).model_dump()

    @app.post("/faculty/cases", status_code=201)
    def create_case(body: Case, actor: FacultyActor):
        """Persist a faculty-authored case to the database. Scorer key stays isolated."""
        library.rubrics_for(body)  # validate rubric_ids exist
        store.save_case(body)
        library.cases[body.id] = body
        return {"id": body.id, "title": body.title, "created_by": actor}

    @app.post("/faculty/encounters", dependencies=[Faculty], status_code=201)
    def create(body: NewEncounter):
        enc, code = encounters.create(body.case_id, body.origin)
        return {"id": enc.id, "student_code": code}

    @app.get("/faculty/encounters", dependencies=[Faculty])
    def queue(state: State = State.IN_REVIEW):
        rows = []
        for e in store.all(state):
            flagged = (
                sum(1 for r in e.ai_scorecard.results if r.status is Status.FLAGGED)
                if e.ai_scorecard
                else 0
            )
            p = e.case.patient
            rows.append(
                {
                    "id": e.id,
                    "case": e.case.title,
                    "state": e.state,
                    "student_id": e.student_id or "anonymous",
                    "cohort": e.cohort,
                    "patient": f"{p.name}, {p.age}{p.sex[0].upper()}",
                    "created_at": e.created_at.isoformat(),
                    "flagged_count": flagged,
                    "ai_draft": (
                        e.ai_scorecard.ai_draft.model_dump()
                        if e.ai_scorecard and e.ai_scorecard.ai_draft
                        else None
                    ),
                    "reviewed_by": e.review.reviewed_by if e.review else "",
                    "final_band": e.review.final_band if e.review else "",
                }
            )
        return sorted(rows, key=lambda x: x["created_at"], reverse=True)

    @app.get("/faculty/encounters/{encounter_id}", dependencies=[Faculty])
    def detail(encounter_id: str):
        enc = store.get(encounter_id)
        return {
            "encounter": enc.model_dump(exclude={"student_code_hash", "voice_session_id"}),
            "has_audio": bool(enc.voice_session_id and enc.audio_purged_at is None),
            "audio_purged_at": enc.audio_purged_at.isoformat() if enc.audio_purged_at else None,
            "audit": store.audit(encounter_id),
        }

    @app.get("/faculty/encounters/{encounter_id}/audio", dependencies=[Faculty])
    def encounter_audio(encounter_id: str):
        """Stream recorded audio for optional faculty verification only. Never tone-scored."""
        enc = store.get(encounter_id)
        if not enc.voice_session_id or enc.audio_purged_at is not None:
            raise NotFound("audio recording unavailable or purged")
        get_audio = getattr(voice, "get_audio", None)
        if not callable(get_audio):
            raise NotFound("active voice provider does not store audio")
        return Response(content=get_audio(enc.voice_session_id), media_type="audio/mpeg")

    @app.delete("/faculty/encounters/{encounter_id}/audio")
    def purge_encounter_audio(encounter_id: str, actor: FacultyActor):
        """Discard vendor audio recording per IRB/student policy and log immutable audit event."""
        enc = store.get(encounter_id)
        if enc.voice_session_id:
            purge = getattr(voice, "purge_conversation", None)
            if callable(purge):
                purge(enc.voice_session_id)
        enc.audio_purged_at = now()
        enc.voice_session_id = None
        store.save(enc, actor, "audio_purged")
        return {"purged": True, "audio_purged_at": enc.audio_purged_at.isoformat()}

    @app.post("/faculty/encounters/{encounter_id}/rescore", dependencies=[Faculty])
    def rescore(encounter_id: str):
        enc = store.get(encounter_id)
        encounters.score(enc, actor="faculty")
        return {"state": enc.state}

    @app.post("/faculty/encounters/{encounter_id}/review")
    def decide(encounter_id: str, body: ReviewDecision, actor: FacultyActor):
        if not body.reviewed_by:
            body = body.model_copy(update={"reviewed_by": actor})
        return {"state": review.decide(encounter_id, body).state}

    @app.get("/faculty/export/{purpose}", dependencies=[Faculty])
    def export(purpose: Purpose):
        return research.export(purpose)

    # Serve built React SPA when deployed as a single container
    dist_dir = ROOT / "frontend" / "dist"
    if (dist_dir / "index.html").is_file():
        assets_dir = dist_dir / "assets"
        if assets_dir.is_dir():
            app.mount("/assets", StaticFiles(directory=assets_dir), name="assets")

        @app.get("/{full_path:path}", include_in_schema=False)
        def spa_fallback(full_path: str):
            candidate = dist_dir / full_path
            if full_path and candidate.is_file():
                return FileResponse(candidate)
            return FileResponse(dist_dir / "index.html")

    return app

"""HTTP layer: authenticate, call a service, return a view. No business logic."""

import hmac
from typing import Annotated

from fastapi import Depends, FastAPI, Header, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.cases.library import Library, persona
from app.core.config import Settings
from app.core.errors import AppError, Forbidden, NotFound
from app.core.models import (
    Consent,
    Encounter,
    Note,
    Origin,
    Persona,
    ReviewDecision,
    State,
    Strict,
)
from app.core.store import Store
from app.encounters.service import EncounterService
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
    if voice is None:
        voice = build_voice(settings)
    encounters = EncounterService(
        store, library, voice, scorer or build_scorer(settings), settings.allow_human_sessions
    )
    review = ReviewService(store)
    research = ResearchService(store, settings.licensing_export_enabled)

    app = FastAPI(title="Clinical Reasoning Simulator")
    app.add_middleware(
        CORSMiddleware,
        allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.exception_handler(AppError)
    def handle(_: Request, exc: AppError):
        return JSONResponse({"detail": str(exc)}, status_code=exc.status)

    def faculty(x_faculty_code: Annotated[str, Header()] = "") -> None:
        if not hmac.compare_digest(x_faculty_code.encode(), settings.faculty_code.encode()):
            raise Forbidden("faculty only")

    def student(encounter_id: str, x_student_code: Annotated[str, Header()] = "") -> Encounter:
        return encounters.for_student(encounter_id, x_student_code)

    Faculty = Depends(faculty)
    Student = Annotated[Encounter, Depends(student)]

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
                },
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
        return [{"id": c.id, "title": c.title, "status": c.status} for c in library.cases.values()]

    @app.post("/faculty/encounters", dependencies=[Faculty], status_code=201)
    def create(body: NewEncounter):
        enc, code = encounters.create(body.case_id, body.origin)
        return {"id": enc.id, "student_code": code}

    @app.get("/faculty/encounters", dependencies=[Faculty])
    def queue(state: State = State.IN_REVIEW):
        return [{"id": e.id, "case": e.case.title, "state": e.state} for e in store.all(state)]

    @app.get("/faculty/encounters/{encounter_id}", dependencies=[Faculty])
    def detail(encounter_id: str):
        enc = store.get(encounter_id)
        return {
            "encounter": enc.model_dump(exclude={"student_code_hash", "voice_session_id"}),
            "audit": store.audit(encounter_id),
        }

    @app.post("/faculty/encounters/{encounter_id}/rescore", dependencies=[Faculty])
    def rescore(encounter_id: str):
        enc = store.get(encounter_id)
        encounters.score(enc, actor="faculty")
        return {"state": enc.state}

    @app.post("/faculty/encounters/{encounter_id}/review", dependencies=[Faculty])
    def decide(encounter_id: str, body: ReviewDecision):
        return {"state": review.decide(encounter_id, body).state}

    @app.get("/faculty/export/{purpose}", dependencies=[Faculty])
    def export(purpose: Purpose):
        return research.export(purpose)

    return app

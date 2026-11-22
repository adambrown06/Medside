"""Owns the encounter lifecycle. State changes happen only through move()."""

import hashlib
import hmac
import logging
import secrets
import uuid

from app.cases.library import Library, persona
from app.core.errors import Conflict, Forbidden
from app.core.models import Consent, Encounter, Note, Origin, State
from app.core.store import Store
from app.scoring import engine
from app.scoring.base import Scorer
from app.voice.base import VoiceProvider, VoiceSession

log = logging.getLogger(__name__)

TRANSITIONS = {
    State.CREATED: {State.IN_PROGRESS},
    State.IN_PROGRESS: {State.NOTE_PENDING},
    State.NOTE_PENDING: {State.SCORING},
    State.SCORING: {State.IN_REVIEW, State.FAILED},
    State.FAILED: {State.SCORING},
    State.IN_REVIEW: {State.RELEASED, State.REJECTED},
}


def move(enc: Encounter, to: State) -> None:
    if to not in TRANSITIONS.get(enc.state, set()):
        raise Conflict(f"cannot go from {enc.state} to {to}")
    enc.state = to


def hash_code(code: str) -> str:
    return hashlib.sha256(code.encode()).hexdigest()


class EncounterService:
    def __init__(
        self,
        store: Store,
        library: Library,
        voice: VoiceProvider,
        scorer: Scorer,
        allow_human: bool = False,
    ):
        self.store = store
        self.library = library
        self.voice = voice
        self.scorer = scorer
        self.allow_human = allow_human

    def create(self, case_id: str, origin: Origin) -> tuple[Encounter, str]:
        """Return the encounter and a one-time-shown student code. No names stored."""
        case = self.library.case(case_id)
        rubrics = self.library.rubrics_for(case)
        if origin is Origin.HUMAN:
            if not self.allow_human:
                raise Forbidden("human sessions are disabled until consent and IRB are settled")
            if case.status != "approved" or any(r.status != "approved" for r in rubrics):
                raise Forbidden("human sessions need an approved case and rubrics")
        code = secrets.token_urlsafe(16)
        enc = Encounter(
            id=uuid.uuid4().hex,
            case=case,
            rubrics=rubrics,
            origin=origin,
            student_code_hash=hash_code(code),
        )
        self.store.save(enc, "faculty", "created", {"origin": origin})
        return enc, code

    def for_student(self, encounter_id: str, code: str) -> Encounter:
        enc = self.store.get(encounter_id)
        if not hmac.compare_digest(enc.student_code_hash, hash_code(code)):
            raise Forbidden("invalid code")
        return enc

    def start(self, enc: Encounter, consent: Consent) -> VoiceSession:
        if not consent.practice:
            raise Forbidden("practice consent is required to start")
        move(enc, State.IN_PROGRESS)
        session = self.voice.start(persona(enc.case))
        enc.consent = consent
        enc.voice_session_id = session.session_id
        self.store.save(enc, "student", "started", {"consent": consent.model_dump(mode="json")})
        return session

    def end_call(self, enc: Encounter) -> None:
        move(enc, State.NOTE_PENDING)
        enc.turns = self.voice.get_transcript(enc.voice_session_id)
        if not any(t.speaker == "student" for t in enc.turns):
            raise Conflict("transcript is empty or not ready")
        self.store.save(enc, "student", "call_ended", {"turns": len(enc.turns)})

    def submit_note(self, enc: Encounter, note: Note) -> None:
        if enc.state is not State.NOTE_PENDING:
            raise Conflict("not waiting for a note")
        enc.note = note
        self.score(enc, actor="student")

    def score(self, enc: Encounter, actor: str) -> None:
        move(enc, State.SCORING)
        enc.error = None
        self.store.save(enc, actor, "scoring_started")
        try:
            enc.ai_scorecard = engine.run(self.scorer, enc.case, enc.rubrics, enc.turns, enc.note)
            move(enc, State.IN_REVIEW)
        except Exception as exc:
            log.exception("scoring failed for %s", enc.id)
            enc.error = type(exc).__name__
            move(enc, State.FAILED)
        self.store.save(enc, "system", enc.state)

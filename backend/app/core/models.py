"""Data contracts shared by every module. Modules exchange only these types."""

from datetime import UTC, datetime
from enum import StrEnum
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator


def now() -> datetime:
    return datetime.now(UTC)


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


# --- Content -----------------------------------------------------------------


class Patient(Strict):
    name: str
    age: int
    sex: str
    opening_line: str
    personality: str
    voice_id: str | None = None


class History(Strict):
    volunteered: list[str]
    on_request: list[str]
    never_volunteer: list[str]
    emotional_cues: list[str] = []
    background: str = ""
    script_stages: list[str] = []
    sp_instructions: str = ""


class ReasoningKey(Strict):
    """Scorer-only. Must never reach the voice vendor or the browser."""

    diagnosis: str
    expected_differential: list[str]
    red_flags: list[str]


class Case(Strict):
    id: str
    version: int
    title: str
    status: Literal["draft", "approved"] = "draft"
    reviewed_by: str | None = None
    patient: Patient
    history: History
    key: ReasoningKey
    rubric_ids: list[str] = Field(min_length=1)
    chart: dict | None = None  # optional student-visible door sheet metadata (vitals, intake, meds)

    @model_validator(mode="after")
    def approved_needs_reviewer(self):
        if self.status == "approved" and not self.reviewed_by:
            raise ValueError("an approved case needs reviewed_by")
        return self


class Persona(Strict):
    """The only part of a case the voice vendor may see."""

    case_id: str
    patient: Patient
    history: History


class RubricItem(Strict):
    id: str
    domain: str
    criterion: str  # scorer-facing, may reveal case answers
    student_text: str  # shown before the encounter, must not reveal case answers
    source: Literal["transcript", "note"] = "transcript"
    rule: str | None = None  # set = scored by code instead of AI
    taught_in: str | None = None  # None = feedback only, never counted in a score
    low_confidence: bool = False


class Rubric(Strict):
    id: str
    version: int
    title: str
    framework: str
    status: Literal["draft", "approved"] = "draft"
    approved_by: str | None = None
    items: list[RubricItem] = Field(min_length=1)

    @model_validator(mode="after")
    def check(self):
        ids = [i.id for i in self.items]
        if len(ids) != len(set(ids)):
            raise ValueError("duplicate item ids")
        if self.status == "approved" and not self.approved_by:
            raise ValueError("an approved rubric needs approved_by")
        return self


# --- Encounter ---------------------------------------------------------------


class Turn(Strict):
    index: int
    speaker: Literal["student", "patient"]
    text: str
    start_s: float | None = None


class Note(Strict):
    problem_representation: str
    differential: list[str] = Field(min_length=1)
    tests: list[str]
    uncertainty: str


class Consent(Strict):
    """Three independent choices. Everything optional defaults to no."""

    version: str
    practice: bool
    research: bool = False
    licensing: bool = False
    recorded_at: datetime = Field(default_factory=now)


class State(StrEnum):
    CREATED = "created"
    IN_PROGRESS = "in_progress"
    NOTE_PENDING = "note_pending"
    SCORING = "scoring"
    IN_REVIEW = "in_review"
    RELEASED = "released"
    REJECTED = "rejected"
    FAILED = "failed"


class Origin(StrEnum):
    SYNTHETIC = "synthetic"
    TEAM_TEST = "team_test"
    HUMAN = "human"


# --- Scoring -----------------------------------------------------------------


class Status(StrEnum):
    MET = "met"
    PARTIAL = "partial"
    NOT_FOUND = "not_found"
    FLAGGED = "flagged"  # evidence failed verification: a human must decide


class Evidence(Strict):
    quote: str
    turn_index: int | None = None  # transcript evidence
    note_field: str | None = None  # note evidence


class ItemResult(Strict):
    item_id: str
    status: Status
    evidence: list[Evidence] = []
    rationale: str = ""
    flag_reason: str | None = None


class DomainScore(Strict):
    domain: str
    earned: float
    possible: int  # 0 = nothing here is approved as taught, so there is no score
    low_confidence: bool = False


class Provenance(Strict):
    scorer: str
    prompt_hash: str
    case_hash: str
    rubric_hashes: dict[str, str]
    scored_at: datetime = Field(default_factory=now)


class AISummaryDraft(Strict):
    """AI-generated pre-grade summary and feedback suggestion. Always awaiting faculty review."""

    transcript_summary: str = ""
    overall_feedback: str = ""
    suggested_band: str = ""
    label: str = "AI-generated draft · awaiting faculty review"


class Scorecard(Strict):
    results: list[ItemResult]
    domains: list[DomainScore]
    provenance: Provenance
    ai_draft: AISummaryDraft | None = None


# --- Review ------------------------------------------------------------------


class ItemEdit(Strict):
    item_id: str
    status: Literal[Status.MET, Status.PARTIAL, Status.NOT_FOUND]
    reason: str = Field(min_length=1)


class TranscriptPin(Strict):
    id: str
    turn_index: int
    time_sec: float
    tag: str
    note: str


class NoteSectionComment(Strict):
    section: str
    tag: str
    comment: str


class ReviewDecision(Strict):
    action: Literal["release", "reject"]
    edits: list[ItemEdit] = []
    comment: str = ""
    reviewed_by: str = ""
    final_band: str = ""
    transcript_pins: list[TranscriptPin] = []
    note_feedback: list[NoteSectionComment] = []
    deidentified_confirmed: bool = False
    decided_at: datetime = Field(default_factory=now)


class Encounter(Strict):
    id: str
    case: Case  # snapshot: later content edits cannot change past scores
    rubrics: list[Rubric]
    origin: Origin
    state: State = State.CREATED
    student_code_hash: str
    student_id: str = ""
    cohort: str = ""
    consent: Consent | None = None
    voice_session_id: str | None = None
    audio_purged_at: datetime | None = None
    turns: list[Turn] = []
    note: Note | None = None
    ai_scorecard: Scorecard | None = None  # never modified after scoring
    final_scorecard: Scorecard | None = None
    review: ReviewDecision | None = None
    error: str | None = None
    created_at: datetime = Field(default_factory=now)

"""Consent and export. Nothing leaves unless every gate passes."""

from typing import Literal

from app.core.errors import Forbidden
from app.core.models import Encounter, State
from app.core.store import Store

Purpose = Literal["research", "licensing"]
SCHEMA_VERSION = "1"


class ResearchService:
    def __init__(self, store: Store, licensing_enabled: bool = False):
        self.store = store
        self.licensing_enabled = licensing_enabled

    def withdraw(self, enc: Encounter, purpose: Purpose) -> None:
        if enc.consent is None:
            raise Forbidden("no consent recorded")
        setattr(enc.consent, purpose, False)
        self.store.save(enc, "student", "consent_withdrawn", {"purpose": purpose})

    @staticmethod
    def eligible(enc: Encounter, purpose: Purpose) -> bool:
        return bool(
            enc.state is State.RELEASED
            and enc.consent
            and getattr(enc.consent, purpose)
            and enc.review.deidentified_confirmed
        )

    def export(self, purpose: Purpose) -> list[dict]:
        if purpose == "licensing" and not self.licensing_enabled:
            raise Forbidden("licensing export is disabled")
        records = [
            self._record(e, purpose)
            for e in self.store.all(State.RELEASED)
            if self.eligible(e, purpose)
        ]
        return records

    @staticmethod
    def _record(enc: Encounter, purpose: Purpose) -> dict:
        data = enc.model_dump(mode="json")
        # Allow-list: ids, codes and vendor session ids are never included.
        return {
            "schema_version": SCHEMA_VERSION,
            "purpose": purpose,
            "origin": data["origin"],
            "consent_version": data["consent"]["version"],
            "case": {"id": enc.case.id, "version": enc.case.version},
            "rubrics": data["rubrics"],
            "turns": data["turns"],
            "note": data["note"],
            "ai_scorecard": data["ai_scorecard"],
            "faculty_edits": data["review"]["edits"],
            "final_scorecard": data["final_scorecard"],
        }

from typing import Protocol

from app.core.models import Persona, Strict, Turn


class VoiceSession(Strict):
    session_id: str
    token: str  # short-lived browser credential


class VoiceProvider(Protocol):
    """Receives a Persona, never a Case, so the scoring key cannot leak."""

    def start(self, persona: Persona) -> VoiceSession: ...

    def get_transcript(self, session_id: str) -> list[Turn]: ...

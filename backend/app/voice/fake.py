import uuid

from app.core.models import Persona, Turn

from .base import VoiceSession


class FakeVoice:
    """Replays saved transcripts. No network, no cost."""

    def __init__(self, transcripts: dict[str, list[Turn]]):
        self.transcripts = transcripts
        self.sessions: dict[str, str] = {}

    def start(self, persona: Persona) -> VoiceSession:
        session_id = uuid.uuid4().hex
        self.sessions[session_id] = persona.case_id
        return VoiceSession(session_id=session_id, token="fake")

    def get_transcript(self, session_id: str) -> list[Turn]:
        return self.transcripts[self.sessions[session_id]]

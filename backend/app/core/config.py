from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

ROOT = Path(__file__).resolve().parents[3]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=ROOT / ".env", extra="ignore")

    faculty_code: str = ""
    session_secret: str = ""
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"
    rate_limit_per_min: int = 120
    scorer: str = "fake"
    scorer_model: str = "claude-haiku-5-5"
    voice: str = "fake"
    elevenlabs_api_key: str = ""
    elevenlabs_voice_id: str = "JBFqnCBsd6RMkjVDRZzb"
    elevenlabs_llm: str = "gemini-2.5-flash"
    voice_record_audio: bool = True  # toggleable; never fed to tone scoring
    voice_retention_days: int = -1  # -1 = retain until faculty purges
    database_url: str = "sqlite:///crs.db"
    content_dir: Path = ROOT / "content"
    allow_human_sessions: bool = False  # turn on only after consent/IRB is settled
    licensing_export_enabled: bool = False

    def signing_secret(self) -> str:
        return self.session_secret or f"dev-{self.faculty_code}"

    def allowed_origins(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

ROOT = Path(__file__).resolve().parents[3]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=ROOT / ".env", extra="ignore")

    faculty_code: str = ""
    scorer: str = "fake"
    scorer_model: str = "claude-haiku-5-5"
    database_url: str = "sqlite:///crs.db"
    content_dir: Path = ROOT / "content"
    allow_human_sessions: bool = False  # turn on only after consent/IRB is settled
    licensing_export_enabled: bool = False

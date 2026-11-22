import json
from pathlib import Path

from app.core.models import ItemResult, Note, Strict, Turn


class Fixture(Strict):
    """A synthetic encounter used for tests and the no-cost demo."""

    case_id: str
    turns: list[Turn]
    note: Note
    results: list[ItemResult]


def load(path: Path) -> Fixture:
    return Fixture.model_validate(json.loads(path.read_text(encoding="utf-8")))


def load_all(content_dir: Path) -> dict[str, Fixture]:
    found = [load(p) for p in sorted((content_dir / "fixtures").glob("*.json"))]
    return {f.case_id: f for f in found}

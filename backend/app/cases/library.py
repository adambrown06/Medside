"""Loads scenarios and rubrics from YAML. New school goal = new file, no code."""

import hashlib
from pathlib import Path

import yaml
from pydantic import BaseModel

from app.core.errors import NotFound
from app.core.models import Case, Persona, Rubric


def content_hash(model: BaseModel) -> str:
    return hashlib.sha256(model.model_dump_json().encode()).hexdigest()[:16]


def persona(case: Case) -> Persona:
    return Persona(case_id=case.id, patient=case.patient, history=case.history)


class Library:
    def __init__(self, root: Path):
        self.rubrics = {r.id: r for r in self._load(root / "rubrics", Rubric)}
        self.cases = {c.id: c for c in self._load(root / "cases", Case)}
        for case in self.cases.values():
            items = [i.id for r in self.rubrics_for(case) for i in r.items]
            if len(items) != len(set(items)):
                raise ValueError(f"{case.id}: item ids must be unique across its rubrics")

    @staticmethod
    def _load(folder: Path, model):
        loaded = [
            model.model_validate(yaml.safe_load(p.read_text(encoding="utf-8")))
            for p in sorted(folder.glob("*.yaml"))
        ]
        ids = [m.id for m in loaded]
        if len(ids) != len(set(ids)):
            raise ValueError(f"duplicate ids in {folder}")
        return loaded

    def case(self, case_id: str) -> Case:
        if case_id not in self.cases:
            raise NotFound(f"unknown case {case_id}")
        return self.cases[case_id]

    def rubrics_for(self, case: Case) -> list[Rubric]:
        missing = [r for r in case.rubric_ids if r not in self.rubrics]
        if missing:
            raise ValueError(f"{case.id}: unknown rubrics {missing}")
        return [self.rubrics[r] for r in case.rubric_ids]

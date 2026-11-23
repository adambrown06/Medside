"""Persistence. An encounter change and its audit event are saved together."""

from sqlalchemy import JSON, Integer, String, create_engine, select
from sqlalchemy.orm import DeclarativeBase, Mapped, Session, mapped_column
from sqlalchemy.pool import StaticPool

from .errors import NotFound
from .models import Case, Encounter, now


class Base(DeclarativeBase):
    pass


class CustomCaseRow(Base):
    __tablename__ = "custom_cases"
    id: Mapped[str] = mapped_column(String, primary_key=True)
    data: Mapped[dict] = mapped_column(JSON)


class EncounterRow(Base):
    __tablename__ = "encounters"
    id: Mapped[str] = mapped_column(String, primary_key=True)
    state: Mapped[str] = mapped_column(String, index=True)
    data: Mapped[dict] = mapped_column(JSON)


class AuditRow(Base):
    __tablename__ = "audit"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    encounter_id: Mapped[str] = mapped_column(String, index=True)
    at: Mapped[str] = mapped_column(String)
    actor: Mapped[str] = mapped_column(String)
    event: Mapped[str] = mapped_column(String)
    detail: Mapped[dict] = mapped_column(JSON)


class Store:
    def __init__(self, url: str):
        options = {}
        if url.startswith("sqlite"):
            options["connect_args"] = {"check_same_thread": False}
            if url == "sqlite://":
                options["poolclass"] = StaticPool
        self.engine = create_engine(url, **options)
        Base.metadata.create_all(self.engine)

    def save(self, enc: Encounter, actor: str, event: str, detail: dict | None = None) -> None:
        with Session(self.engine) as s, s.begin():
            s.merge(EncounterRow(id=enc.id, state=enc.state, data=enc.model_dump(mode="json")))
            s.add(
                AuditRow(
                    encounter_id=enc.id,
                    at=now().isoformat(),
                    actor=actor,
                    event=event,
                    detail=detail or {},
                )
            )

    def get(self, encounter_id: str) -> Encounter:
        with Session(self.engine) as s:
            row = s.get(EncounterRow, encounter_id)
            if row is None:
                raise NotFound("encounter not found")
            return Encounter.model_validate(row.data)

    def all(self, state: str | None = None) -> list[Encounter]:
        query = select(EncounterRow)
        if state:
            query = query.where(EncounterRow.state == state)
        with Session(self.engine) as s:
            return [Encounter.model_validate(r.data) for r in s.scalars(query)]

    def audit(self, encounter_id: str) -> list[dict]:
        query = select(AuditRow).where(AuditRow.encounter_id == encounter_id).order_by(AuditRow.id)
        with Session(self.engine) as s:
            return [
                {"at": r.at, "actor": r.actor, "event": r.event, "detail": r.detail}
                for r in s.scalars(query)
            ]

    def save_case(self, case: Case) -> None:
        with Session(self.engine) as s, s.begin():
            s.merge(CustomCaseRow(id=case.id, data=case.model_dump(mode="json")))

    def all_cases(self) -> list[Case]:
        with Session(self.engine) as s:
            return [Case.model_validate(r.data) for r in s.scalars(select(CustomCaseRow))]

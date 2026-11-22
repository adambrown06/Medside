import pytest
from fastapi.testclient import TestClient

from app.api import create_app
from app.cases.library import Library
from app.core.config import Settings
from app.fixtures import load_all

CASE = "chest-pain-58m"


@pytest.fixture
def settings():
    return Settings(
        _env_file=None,
        faculty_code="test-faculty",
        scorer="fake",
        database_url="sqlite://",
        allow_human_sessions=False,
        licensing_export_enabled=False,
    )


@pytest.fixture
def library(settings):
    return Library(settings.content_dir)


@pytest.fixture
def sample(settings):
    return load_all(settings.content_dir)[CASE]


@pytest.fixture
def client(settings):
    return TestClient(create_app(settings))


@pytest.fixture
def flow(client, sample):
    return Flow(client, sample)


class Flow:
    """Drives an encounter through the public API."""

    def __init__(self, client, sample):
        self.client, self.sample = client, sample
        self.fac = {"X-Faculty-Code": "test-faculty"}
        r = client.post("/faculty/encounters", json={"case_id": CASE}, headers=self.fac)
        assert r.status_code == 201
        self.id = r.json()["id"]
        self.stu = {"X-Student-Code": r.json()["student_code"]}

    def student(self, method, path="", **kw):
        return self.client.request(method, f"/student/{self.id}{path}", headers=self.stu, **kw)

    def to_review(self, **consent):
        body = {"version": "t1", "practice": True, **consent}
        assert self.student("POST", "/start", json=body).status_code == 200
        assert self.student("POST", "/end").status_code == 200
        r = self.student("POST", "/note", json=self.sample.note.model_dump())
        assert r.status_code == 200, r.text
        return r.json()["state"]

    def review(self, **body):
        return self.client.post(
            f"/faculty/encounters/{self.id}/review",
            json={"action": "release", **body},
            headers=self.fac,
        )

    def export(self, purpose="research"):
        return self.client.get(f"/faculty/export/{purpose}", headers=self.fac)

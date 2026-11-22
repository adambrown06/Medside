# Clinical Reasoning Simulator

Voice patient practice for medical students, with evidence-checked feedback that faculty control.
Formative use only. All clinical content is an unreviewed draft.

## Run
```bash
cd backend
python -m venv .venv
.venv/Scripts/activate        # macOS/Linux: source .venv/bin/activate
pip install -e ".[dev]"
pytest
python -m app.cli validate
python -m app.cli score ../content/fixtures/chest-pain-58m.json
```
API: copy `.env.example` to `.env`, set `FACULTY_CODE`, then
`uvicorn app.api:create_app --factory` and open `/docs`.

Defaults use fake voice and scoring, so nothing is billed. See [architecture](docs/ARCHITECTURE.md) and [handoff](docs/HANDOFF.md).

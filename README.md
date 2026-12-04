# Clinical Reasoning Simulator (Medside)

**AI-enabled voice patient practice for medical students, with evidence-checked rubric scoring and retained faculty control.**

> **Disclaimer:** Formative educational use only. All clinical case content is an unreviewed draft and is not intended for clinical diagnosis or patient care.

---

## Purpose & Stakeholder Value
Medical students need high-volume, realistic patient-encounter practice to build clinical reasoning and communication skills, but standardized patients and faculty-graded OSCEs are expensive and scheduling-constrained. **Medside** provides:
- **Students:** On-demand, realistic voice-based clinical encounters with immediate structured note-taking and verbatim feedback.
- **Faculty:** Scalable formative assessment where educators author/upload cases, review AI-suggested rubric scores against exact transcript evidence, override flags, add timestamped coaching pins, and explicitly release feedback.

---

## Architecture Summary
- **`frontend/`**: React + TypeScript + Vite web application (Landing Page, Student Portal & Voice Exam Room, Faculty Review Queue & Case Studio).
- **`backend/`**: FastAPI service (`app.api:create_app`) + CLI (`app.cli`) handling session orchestration, voice/scoring adapters, and rubric validation.
- **`content/`**: Structured clinical case definitions, rubrics, and sample fixtures (e.g., `content/fixtures/chest-pain-58m.json`).
- **`docs/`**: System architecture ([ARCHITECTURE.md](docs/ARCHITECTURE.md)) and handoff notes ([HANDOFF.md](docs/HANDOFF.md)).
- **Deployment:** Containerized via `Dockerfile` and configured for Render (`render.yaml`).

---

## Prerequisites
- **Python 3.11+** (tested on Python 3.13)
- **Node.js 18+** & **npm** (for frontend)

---

## Setup & Run Instructions

### 1. Backend
```bash
cd backend
python -m venv .venv
.venv/Scripts/activate        # macOS/Linux: source .venv/bin/activate
pip install -e ".[dev]"
```

Copy `.env.example` to `.env` at the repository root and set `FACULTY_CODE` (defaults use fake voice and scoring providers so nothing is billed locally):
```bash
uvicorn app.api:create_app --factory --reload
```
Open `/docs` for the interactive FastAPI Swagger UI.

### 2. Frontend
```bash
cd frontend
npm install
npm run dev
```

### 3. CLI Validation & Sample Scoring
```bash
cd backend
python -m app.cli validate
python -m app.cli score ../content/fixtures/chest-pain-58m.json
```

---

## Testing
Run the backend test suite:
```bash
cd backend
pytest
```
The test suite covers 5 modules in `backend/tests/` (`test_claude.py`, `test_platform.py`, `test_scoring.py`, `test_voice.py`, `test_workflow.py`).

---

## Sample & Authorized Data Guidance
- All included clinical cases and fixtures in `content/` are synthetic, formative-only drafts.
- **Do not** commit `.env` files, API keys, or any real patient/PHI data.

---

## Known Limitations
- Clinical case content is an unreviewed draft; faculty must review and approve cases before formal curriculum use.
- Default local configuration uses deterministic fake voice/scoring adapters unless live API keys are configured in `.env`.
- No production EHR or LMS (e.g., Canvas) integration in this prototype.

---

## License & Contributing
- Licensed under the [MIT License](LICENSE).
- See [CONTRIBUTING.md](CONTRIBUTING.md) for development guidelines.

# Handoff (for any engineer or AI agent)

Last updated 2026-11-22. Repo: https://github.com/adambrown06/clinical-reasoning-simulator (private).

## What this is
A voice patient simulator for medical students. A voice AI plays a patient; the student interviews, then writes a short note. Scoring is **AI finds evidence, code verifies and calculates, faculty decide**. Feedback reaches students only after faculty release it. Formative use only.

Goals: (1) a trusted, auditable scoring layer for schools, (2) a consented, linkable record of transcript + note + scores + faculty corrections that can later be licensed, (3) expand beyond MD schools (nursing, PA, residency).

Main competitor: MedSimAI (Cornell). It already has voice, quoted feedback, custom rubrics, notes, faculty review. Our edge must be machine-verified evidence, measured AI-vs-faculty agreement, and clean consent.

## Status
| Step | State |
|---|---|
| 0 Foundation, 1 Scoring, 2 Workflow | Done. Live Claude Haiku check verified (11/11 identical across 3 runs, 0 flagged) |
| 3 ElevenLabs voice + leakage probe (Phase 1) | Done in code + CI. Live ElevenLabs call pending `sk_...` API key in `.env` |
| 4 Student and faculty screens (Phase 1.5 + 2) | Not started |
| 5 Two more cases, export polish, deployment (Phase 2 + 3) | Not started |

Scorer default is `claude-haiku-5-5`. Live API check against `content/fixtures/chest-pain-58m.json` (`--scorer claude --repeat 3`) returned 0 `FLAGGED` items and 11/11 identical judgments across all 3 runs.

## Not verified yet
- Live ElevenLabs voice call (adapter + leakage probe are tested with mocked HTTP in CI; live verification requires replacing the ElevenLabs key ID in `.env` with a secret key starting with `sk_`).
- No clinician has reviewed the case or any rubric. All are drafts, so every score shows "not scored".
- The shared faculty code and lack of rate limiting make this local-demo only.

## Immediate next steps
1. Swap `ELEVENLABS_API_KEY` in local `.env` to a valid secret key starting with `sk_` (never commit `.env` or paste keys in chat) to verify live ElevenLabs agent creation, signed URL, and timestamped transcript fetch.
2. Phase 1.5: Set up the React + TypeScript + Tailwind v4 + `shadcn/ui` frontend shell with the "Clinical Editorial Calm" tokens, ElevenLabs UI (`Orb`, `LiveWaveform`, `AudioPlayer`), and split-pane primitives.
3. Phase 2: Build the 4 Student screens and 3 Faculty screens (Triage Queue, Glass-Box Split-Screen Verifier with synced audio playback, Agreement Dashboard & Rubric Studio) plus two more cases (difficult news, shortness of breath).
4. Phase 3: End-to-end robustness, WCAG 2.1 AA audit, accent/dialect fairness & multi-pass stability audit, and pilot field-research readiness.

## Run
```
cd backend && python -m venv .venv && .venv/Scripts/activate && pip install -e ".[dev]"
pytest && python -m app.cli validate
python -m app.cli score ../content/fixtures/chest-pain-58m.json
```
API: set `FACULTY_CODE` in `.env`, then `uvicorn app.api:create_app --factory`.

## Rules that must not be broken
1. Never send `Case.key` anywhere except the scorer. The voice vendor gets a `Persona`.
2. Never overwrite `ai_scorecard`; faculty edits live in `final_scorecard`.
3. A quote must exist in the cited student turn or note field. Failures are `FLAGGED` and block release.
4. Only items with `taught_in` in an *approved* rubric count toward a score. Do not set these without the school's approval.
5. Do not score vocal tone, pitch or accent. Wording, structure and response to scripted cues only.
6. Human sessions (`ALLOW_HUMAN_SESSIONS`) and licensing export (`LICENSING_EXPORT_ENABLED`) stay off until consent, IRB and school agreements are settled.
7. Consent has three separate choices (practice, research, licensing). Optional ones default to no.
8. Do not use `temperature`, `top_p` or `top_k` with current Claude models, or assistant prefill.
9. Keep one scorer model version throughout any study.
10. No claims that any school or staff member has confirmed the need. None has.

## Layout
`backend/app/{core,cases,voice,scoring,encounters,review,research}` modules; `content/{cases,rubrics,fixtures}` YAML/JSON; `docs/ARCHITECTURE.md`; tests in `backend/tests`. See ARCHITECTURE.md for module responsibilities.

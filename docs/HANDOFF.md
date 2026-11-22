# Handoff (for any engineer or AI agent)

Last updated 2026-11-22. Repo: https://github.com/adambrown06/clinical-reasoning-simulator (private).

## What this is
A voice patient simulator for medical students. A voice AI plays a patient; the student interviews, then writes a short note. Scoring is **AI finds evidence, code verifies and calculates, faculty decide**. Feedback reaches students only after faculty release it. Formative use only.

Goals: (1) a trusted, auditable scoring layer for schools, (2) a consented, linkable record of transcript + note + scores + faculty corrections that can later be licensed, (3) expand beyond MD schools (nursing, PA, residency).

Main competitor: MedSimAI (Cornell). It already has voice, quoted feedback, custom rubrics, notes, faculty review. Our edge must be machine-verified evidence, measured AI-vs-faculty agreement, and clean consent.

## Status
| Step | State |
|---|---|
| 0 Foundation, 1 Scoring, 2 Workflow | Done. 37 tests pass, CI green |
| 3 ElevenLabs voice | Not started |
| 4 Student and faculty screens | Not started |
| 5 Two more cases, export polish, deployment | Not started |

Scorer default is `claude-haiku-5-5`. A small blind test (4 synthetic encounters, 36 judgments) had Haiku, Sonnet and Opus all correct. This was too easy to rank them and was not run through the real API. GPT and Gemini were not tested.

## Not verified yet
- No paid model call has been made. Run the live check below first.
- No clinician has reviewed the case or any rubric. All are drafts, so every score shows "not scored".
- Voice is a fake that replays a saved transcript.
- The shared faculty code and lack of rate limiting make this local-demo only.

## Immediate next steps
1. Put keys in `.env` (copy `.env.example`; never commit it or paste keys in chat): `ANTHROPIC_API_KEY`, later `ELEVENLABS_API_KEY`, optionally `OPENAI_API_KEY` and `GEMINI_API_KEY` for a scorer comparison.
2. Live scoring check (3 paid calls, expected under $1 total):
   `cd backend && set -a && source ../.env && set +a && .venv/Scripts/python -m app.cli score ../content/fixtures/chest-pain-58m.json --scorer claude --repeat 3`
   Confirm no `FLAGGED` items on the fixture and identical results across runs. If Haiku rejects a request setting in `app/scoring/claude.py` (`output_config` effort), fix it there.
3. Step 3: implement `VoiceProvider` in `app/voice/elevenlabs.py`. Create one private agent per case from `persona()` only (never the key). Disable client overrides, recording off, short retention. Use a server-issued short-lived token. Fetch the transcript after the call and map to `Turn` (keep timing if present). Probe script: 0 leaks of `never_volunteer` facts. Wire it in `api.create_app`.
4. Step 4: React + Vite student and faculty screens (ElevenLabs React SDK). Faculty queue, scorecard with one-click evidence, flagged-item resolution.
5. Step 5: two more cases (difficult news, shortness of breath), deployment, fairness and item-level agreement reports.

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

"""Real-time semantic AI encounter grader powered by Claude.

Evaluates a student's transcript and post-encounter note against the case's rubric items,
returning exact student turn indices, verbatim quotes, concise rationales, and aligned
competency bands.
"""

from __future__ import annotations

import json
import os
from typing import Literal

from pydantic import BaseModel


class GradeTurnIn(BaseModel):
    index: int
    speaker: str
    text: str
    start_sec: float = 0.0


class GradeItemIn(BaseModel):
    id: str
    domain: str
    criterion: str
    source: Literal["transcript", "note"] = "transcript"


class GradeNoteIn(BaseModel):
    problem_representation: str = ""
    differential: list[str] = []
    tests: list[str] = []
    uncertainty: str = ""


class GradeEncounterRequest(BaseModel):
    case_title: str
    student_id: str = "Student"
    transcript: list[GradeTurnIn]
    note: GradeNoteIn
    items: list[GradeItemIn]


class _GradedItemLLM(BaseModel):
    id: str
    ai_status: Literal["met", "not_found", "flagged"]
    turn_index: int | None = None
    quote: str | None = None
    rationale: str


class _GradedOutputLLM(BaseModel):
    items: list[_GradedItemLLM]
    transcript_summary: str
    overall_feedback: str


SYSTEM_PROMPT = """You are an attending physician grading a medical student's simulated patient encounter against a structured clinical rubric.

For EACH rubric item, carefully read the ENTIRE transcript in chronological order and decide:
- "met": The student clearly demonstrated this clinical behavior in the transcript (or note, if source="note").
- "not_found": The student did NOT do it, or did it poorly / inappropriately / at the wrong time.
- "flagged": Genuinely ambiguous or partial performance that requires attending physician judgment.

CRITICAL RULES FOR ACCURACY & TIMING:
1. Check EVERY student turn carefully — do not miss natural clinical phrasing (e.g., asking "what have you been told so far?", "what are you expecting?", "what do you know about why you had the MRI?" counts as SPIKES Perception; asking "is there someone/somebody I can call?" or discussing "surgery or chemo / treatment options / next steps" counts as Strategy & Support).
2. Timing matters:
   - SPIKES Perception MUST occur BEFORE the student discloses the diagnosis/bad news. Do NOT credit "I completely understand that this is hard news" (empathy after disclosure) as Perception!
   - SPIKES Warning Shot MUST occur BEFORE stating the diagnosis (e.g. "I wish I had better news", "unfortunately the results show something serious", "are you ready to go over this?").
   - NURSE Empathy should credit genuine validation/pausing for emotion, NOT a stock phrase paired with harsh or dismissive delivery.
3. For every "met" or "flagged" transcript item:
   - Return the EXACT `turn_index` of the BEST matching STUDENT turn (never a patient turn!).
   - Copy `quote` verbatim from that student turn.
4. For "not_found" items, set `turn_index` to null and `quote` to null.
5. Keep each `rationale` to 1 concise, factual sentence.
6. Write a concise 2-sentence `transcript_summary` and a brief formative `overall_feedback` draft.
7. Return exactly one entry per input rubric item, preserving each item's `id`."""


def grade_encounter_with_claude(
    req: GradeEncounterRequest, *, model: str
) -> dict:
    """Grade an encounter semantically with Claude, verifying turn indices against transcript."""
    if not os.getenv("ANTHROPIC_API_KEY"):
        raise RuntimeError("ANTHROPIC_API_KEY is not configured")

    import anthropic

    student_turns_by_idx = {
        t.index: t for t in req.transcript if t.speaker.upper() == "STUDENT"
    }

    payload = {
        "case_title": req.case_title,
        "rubric_items": [i.model_dump() for i in req.items],
        "transcript": [
            {
                "index": t.index,
                "speaker": t.speaker.upper(),
                "time_sec": int(t.start_sec),
                "text": t.text,
            }
            for t in req.transcript
        ],
        "note": req.note.model_dump(),
    }

    client = anthropic.Anthropic()
    resp = client.messages.parse(
        model=model,
        max_tokens=4096,
        system=SYSTEM_PROMPT,
        output_format=_GradedOutputLLM,
        messages=[{"role": "user", "content": json.dumps(payload, ensure_ascii=False)}],
    )
    if resp.parsed_output is None:
        raise RuntimeError(f"Claude grading failed: {resp.stop_reason}")

    out = resp.parsed_output
    by_id = {r.id: r for r in out.items}

    verified_items: list[dict] = []
    for item in req.items:
        r = by_id.get(item.id)
        if not r:
            verified_items.append(
                {
                    "id": item.id,
                    "aiStatus": "flagged",
                    "rationale": "Flagged for attending physician review.",
                }
            )
            continue

        turn_index = r.turn_index
        quote = r.quote
        time_sec: int | None = None

        if item.source == "transcript" and turn_index is not None:
            matched_turn = student_turns_by_idx.get(turn_index)
            if matched_turn:
                time_sec = int(matched_turn.start_sec)
                if not quote or quote.strip().lower() not in matched_turn.text.lower():
                    quote = matched_turn.text
            else:
                turn_index = None
                quote = None

        verified_items.append(
            {
                "id": item.id,
                "aiStatus": r.ai_status,
                "turnIndex": turn_index,
                "timeSec": time_sec,
                "quote": quote,
                "rationale": r.rationale,
            }
        )

    met_count = sum(1 for i in verified_items if i["aiStatus"] == "met")
    has_flagged = any(i["aiStatus"] == "flagged" for i in verified_items)
    ratio = met_count / len(verified_items) if verified_items else 0.0
    is_dn = any(i.id.startswith("dn-") for i in req.items) or any(
        k in req.case_title.lower() for k in ("bad news", "difficult news", "biopsy", "prognosis")
    )

    suggested_band = "Needs Remediation — Incomplete Assessment"
    suggested_grade = "Needs Remediation"
    if not has_flagged and ratio >= 0.9:
        suggested_band = "Entrustable — Complete & Empathetic"
        suggested_grade = "Honors · Distinction"
    elif not has_flagged and ratio >= 0.6:
        suggested_band = "Proficient — Targeted Follow-Up"
        suggested_grade = "Pass · Proficient"
    elif ratio >= 0.4:
        suggested_band = (
            "Developing — Review Emotional Pacing"
            if is_dn
            else "Developing — Review Interview Breadth"
        )
        suggested_grade = "Borderline · Developing"

    return {
        "graded_by": model,
        "items": verified_items,
        "suggestedBand": suggested_band,
        "suggestedGrade": suggested_grade,
        "transcriptSummary": out.transcript_summary,
        "overallFeedback": out.overall_feedback,
    }

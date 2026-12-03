"""Modular Standardized Patient (SP) script parser.

Supports both:
- Empathy / Delivering Difficult News scripts (Patient Background, staged emotional arc,
  triggered phrases, SP acting instructions)
- Diagnostic / History-Taking scripts (HPI, PMH/PSH, meds, allergies, ROS, red flags,
  on-request facts, primary diagnosis)

Uses Claude structured output when ANTHROPIC_API_KEY is available, with a thorough
deterministic parser as a zero-dependency fallback so real SP scripts always parse cleanly.
"""

from __future__ import annotations

import os
import re

from app.core.models import Strict


class ParsedCaseDraft(Strict):
    # Core station & patient demographics
    title: str = "Clinical Encounter"
    encounter_type: str = "diagnostic"
    specialty: str = "Internal Medicine"
    setting: str = "Outpatient Clinic"
    duration_min: int = 8
    patient_name: str = ""
    patient_age: int = 50
    patient_sex: str = "Female"
    demeanor: str = ""

    # Student-visible door sheet
    chief_complaint: str = ""
    opening_line: str = ""
    intake_note: str = ""
    medications: str = ""
    allergies: str = "NKDA"
    pre_visit_result: str = ""

    # Standardized Patient (SP) script fields -> fed directly to ElevenLabs voice agent
    patient_background: str = ""
    script_stages: list[str] = []
    history_on_request: list[str] = []
    private_worries: list[str] = []
    emotional_cues: list[str] = []
    sp_instructions: str = ""

    # Scorer-only (isolated from voice agent & student)
    primary_diagnosis: str = ""
    red_flags: str = ""


_SPECIALTY_MAP = [
    ("neurology", "Neurology", "Neurology Clinic"),
    ("oncology", "Oncology", "Oncology Clinic"),
    ("cardiology", "Cardiology", "Cardiology Clinic"),
    ("pulmonology", "Pulmonology", "Pulmonology Clinic"),
    ("pediatrics", "Pediatrics", "Pediatrics Clinic"),
    ("psychiatry", "Psychiatry", "Behavioral Health Clinic"),
    ("obstetrics", "OB/GYN", "OB/GYN Clinic"),
    ("gynecology", "OB/GYN", "OB/GYN Clinic"),
    ("emergency", "Emergency Medicine", "Emergency Department"),
    ("surgery", "General Surgery", "Surgery Clinic"),
    ("primary care", "Family Medicine", "Outpatient Primary Care"),
    ("family medicine", "Family Medicine", "Family Medicine Clinic"),
    ("internal medicine", "Internal Medicine", "Internal Medicine Clinic"),
]

_DIFFICULT_NEWS_SIGNALS = (
    "breaking bad news",
    "bad news",
    "difficult news",
    "spikes",
    "upon receiving the news",
    "processing the diagnosis",
    "biopsy result",
    "terminal",
    "prognosis",
    "am i going to die",
)


def _clean_quote(val: str) -> str:
    return val.strip().strip('"\'“”‘’').strip()


def _extract_patient_name(text: str) -> str:
    m = re.search(
        r"(?im)^\s*(?:patient\s+)?name\s*:\s*[\"“']?([A-Z][a-z]+(?:\s+[A-Z][a-z\-']+){0,2})[\"”'\.]?",
        text,
    )
    if m:
        return m.group(1).strip(" .")
    m = re.search(r"\b(?:Mr\.|Mrs\.|Ms\.|Miss)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)", text)
    if m:
        return m.group(1).strip(" .")
    return ""


def _extract_age_and_sex(text: str) -> tuple[int, str]:
    age = 50
    sex = "Female"
    m = re.search(r"\b(\d{2})\s*[- ]?year[- ]?old\s+(female|male|woman|man)\b", text, re.I)
    if m:
        age = int(m.group(1))
        sex = "Male" if m.group(2).lower() in ("male", "man") else "Female"
        return age, sex
    m = re.search(r"\b(\d{2})\s*([FM])\b", text)
    if m:
        age = int(m.group(1))
        sex = "Male" if m.group(2).upper() == "M" else "Female"
        return age, sex
    m_age = re.search(r"(?i)(?:age|i'm|i am)\s*[:.]?\s*(\d{2})\b", text)
    if m_age:
        age = int(m_age.group(1))
    if re.search(r"\b(male|man|he/him|his wife)\b", text, re.I) and not re.search(
        r"\b(female|woman|she/her|her mother)\b", text, re.I
    ):
        sex = "Male"
    return age, sex


def _extract_specialty_and_setting(text: str) -> tuple[str, str]:
    lower = text.lower()
    for kw, spec, setting in _SPECIALTY_MAP:
        if kw in lower:
            return spec, setting
    return "Internal Medicine", "Outpatient Clinic"


def _extract_section(text: str, heading_pattern: str, stop_pattern: str) -> str:
    m = re.search(
        rf"(?is)(?:^|\n)\s*{heading_pattern}\s*:?\s*\n(.*?)(?=\n\s*{stop_pattern}\b|\Z)",
        text,
    )
    if not m:
        return ""
    return re.sub(r"\s+", " ", m.group(1)).strip()


def _parse_stages(text: str) -> list[str]:
    """Parse staged SP script blocks like 'Opening the Consultation — Calm, mildly anxious'."""
    lines = [ln.strip() for ln in text.splitlines() if ln.strip()]
    stages: list[str] = []
    current_heading = ""
    current_tone = ""
    current_beats: list[str] = []

    stage_header_re = re.compile(
        r"^([A-Z][A-Za-z0-9 &/]+?)\s*[—–-]\s*([A-Za-z ,/]+)$"
    )

    def flush():
        nonlocal current_heading, current_tone, current_beats
        if current_heading and (current_beats or current_tone):
            prefix = f"{current_heading} ({current_tone})" if current_tone else current_heading
            beats_str = " | ".join(current_beats)
            stages.append(f"{prefix}: {beats_str}" if beats_str else prefix)
        current_heading = ""
        current_tone = ""
        current_beats = []

    for ln in lines:
        if re.match(r"(?i)^sp\s+instructions\s*:", ln):
            flush()
            break
        m = stage_header_re.match(ln)
        if m and not ln.lower().startswith(("body language:", "tone:", "name:", "dob")):
            flush()
            current_heading = m.group(1).strip()
            current_tone = m.group(2).strip()
            continue
        if not current_heading:
            continue
        if ln.lower().startswith("body language:") or ln.lower().startswith("tone:"):
            tone_m = re.search(r"(?i)tone\s*:\s*(.+)$", ln)
            if tone_m and not current_tone:
                current_tone = tone_m.group(1).strip().rstrip(".")
            continue
        # Skip basic demographics lines already captured
        if re.match(r"(?i)^(name|dob/age|dob|age)\s*:", ln):
            continue
        current_beats.append(ln)

    flush()
    return stages


def parse_script_deterministic(text: str) -> ParsedCaseDraft:
    """Parse real standardized patient scripts reliably without requiring an LLM."""
    cleaned = text.strip()
    lines = [ln.strip() for ln in cleaned.splitlines() if ln.strip()]
    lower = cleaned.lower()

    is_dn = any(sig in lower for sig in _DIFFICULT_NEWS_SIGNALS)
    encounter_type = "difficult_news" if is_dn else "diagnostic"

    name = _extract_patient_name(cleaned)
    age, sex = _extract_age_and_sex(cleaned)
    specialty, setting = _extract_specialty_and_setting(cleaned)

    # Chief complaint
    cc_m = re.search(r"(?im)^\s*chief\s+complaint\s*:\s*(.+)$", cleaned)
    chief_complaint = _clean_quote(cc_m.group(1)) if cc_m else ""

    # Patient background paragraph
    background = _extract_section(
        cleaned,
        r"(?:patient\s+)?background",
        r"(?:standardized\s+patient\s+script|sp\s+script|opening\s+the\s+consultation|history\s+of\s+present\s+illness|hpi|sp\s+instructions)",
    )

    # SP instructions
    sp_m = re.search(r"(?is)sp\s+instructions\s*:\s*(.+?)(?=\n\n|\Z)", cleaned)
    sp_instructions = re.sub(r"\s+", " ", sp_m.group(1)).strip() if sp_m else ""

    # Stages (empathy/difficult news arc or structured interview sections)
    stages = _parse_stages(cleaned)

    # Baseline demeanor from first stage or background
    demeanor = ""
    tone_m = re.search(r"(?i)tone\s*:\s*([^\n.]+)", cleaned)
    if tone_m:
        demeanor = tone_m.group(1).strip()
    elif "anxious" in lower:
        demeanor = "Mildly anxious, conversational, optimistic initially"
    else:
        demeanor = "Composed, conversational, realistic"

    # Title: first non-empty heading, enriched if generic like "BREAKING BAD NEWS"
    raw_first = lines[0].strip("# ").strip() if lines else "Clinical Encounter"
    if raw_first.isupper() and len(raw_first) < 40:
        title = raw_first.title()
    else:
        title = raw_first[:80]
    if title.lower() in ("breaking bad news", "standardized patient script") and chief_complaint:
        title = f"{title} — {chief_complaint[:48].rstrip('.')}"

    # Opening line & chief complaint fallback
    opening_line = chief_complaint
    if not chief_complaint:
        # Take first concise sentence of background or text
        src = background or cleaned
        first_sent = re.split(r"(?<=[.!?])\s+", src)[0]
        chief_complaint = first_sent[:160]

    # Student-safe intake note (avoid leaking hidden diagnosis)
    intake_note = (
        f"{age}-year-old {sex.lower()} presenting to {setting} for follow-up."
        if is_dn
        else f"{age}-year-old {sex.lower()} presenting to {setting} with: {chief_complaint}"
    )

    # Meds & allergies
    med_m = re.search(r"(?im)^\s*(?:active\s+)?medications?\s*:\s*(.+)$", cleaned)
    medications = med_m.group(1).strip() if med_m else ""
    alg_m = re.search(r"(?im)^\s*allergies\s*:\s*(.+)$", cleaned)
    allergies = alg_m.group(1).strip() if alg_m else "NKDA"

    # Pre-visit imaging / lab result hint
    pre_visit = ""
    if "mri" in lower:
        pre_visit = "Brain MRI completed last week — results pending discussion with physician."
    elif "biopsy" in lower:
        pre_visit = "Pathology / biopsy report available for physician review."

    # On-request facts (for diagnostic scripts or bulleted history facts)
    on_request: list[str] = []
    if not stages:
        for ln in lines[1:]:
            if re.match(r"^[-•*]\s+", ln):
                on_request.append(re.sub(r"^[-•*]\s+", "", ln).strip())

    # Private worries / emotional cues
    emotional_cues: list[str] = []
    for ln in lines:
        if any(k in ln.lower() for k in ("mother", "kids", "children", "family", "dying", "die", "suffer")):
            q_m = re.search(r"[\"“]([^\"”]+)[\"”]", ln)
            if q_m and q_m.group(1) not in emotional_cues:
                emotional_cues.append(q_m.group(1))
    emotional_cues = emotional_cues[:4]

    return ParsedCaseDraft(
        title=title,
        encounter_type=encounter_type,
        specialty=specialty,
        setting=setting,
        duration_min=10 if is_dn else 8,
        patient_name=name or "Patient",
        patient_age=age,
        patient_sex=sex,
        demeanor=demeanor,
        chief_complaint=chief_complaint,
        opening_line=opening_line,
        intake_note=intake_note,
        medications=medications,
        allergies=allergies,
        pre_visit_result=pre_visit,
        patient_background=background,
        script_stages=stages,
        history_on_request=on_request,
        private_worries=[],
        emotional_cues=emotional_cues,
        sp_instructions=sp_instructions,
        primary_diagnosis="",
        red_flags="",
    )


def parse_case_script_text(text: str, *, model: str) -> ParsedCaseDraft:
    """Parse an uploaded SP script using Claude if available, else deterministic parser."""
    cleaned = text.strip()
    if os.getenv("ANTHROPIC_API_KEY"):
        try:
            import anthropic

            client = anthropic.Anthropic()
            resp = client.messages.parse(
                model=model,
                max_tokens=3000,
                system=(
                    "You are extracting a real Standardized Patient (SP) script into modular "
                    "OSCE station fields.\n"
                    "- Set encounter_type to 'difficult_news' for breaking bad news, empathy, "
                    "biopsy/MRI disclosure, or prognosis scripts; otherwise 'diagnostic'.\n"
                    "- Extract exact patient_name, patient_age, patient_sex ('Male' or 'Female'), "
                    "specialty, clinical setting, and baseline demeanor/tone.\n"
                    "- Keep student-visible door sheet fields (chief_complaint, intake_note, "
                    "pre_visit_result) concise and never leak hidden diagnoses if the student "
                    "must discover them.\n"
                    "- Put the full Patient Background narrative in patient_background.\n"
                    "- For staged scripts (e.g., Opening -> Prior to News -> Receiving News -> "
                    "Processing -> Family Concerns -> Closing), put each phase and its key "
                    "triggered quotes as an item in script_stages.\n"
                    "- For diagnostic scripts, put facts revealed only when asked in "
                    "history_on_request, held-back concerns in private_worries, and emotional "
                    "moments in emotional_cues.\n"
                    "- Put SP acting/pacing guidance in sp_instructions."
                ),
                output_format=ParsedCaseDraft,
                messages=[{"role": "user", "content": cleaned}],
            )
            if resp.parsed_output is not None:
                return resp.parsed_output
        except Exception:
            pass

    return parse_script_deterministic(cleaned)

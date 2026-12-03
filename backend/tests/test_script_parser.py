"""Tests for modular Standardized Patient (SP) script parser and voice prompt handoff."""

from app.cases.script_parser import parse_script_deterministic
from app.core.models import History, Patient, Persona
from app.voice.elevenlabs import build_patient_prompt

JENNIFER_SCRIPT = """BREAKING BAD NEWS
Patient Background
The patient is a 50-year-old female who presented to the neurology clinic last week for an initial consultation following several weeks of persistent headaches, intermittent dizziness, and occasional difficulty concentrating. During the previous consultation, the attending physician ordered an MRI of the brain to further investigate the cause of her symptoms. The patient returns today to review the results of the MRI with the physician. She is mildly anxious but remains optimistic, believing her symptoms may be attributed to stress or migraines. She has two children and a family history of cancer, having lost her mother to a brain tumor several years ago. The patient is unaware of the MRI findings and is not anticipating a serious diagnosis. Throughout the encounter, her emotional state should evolve naturally from mild apprehension to shock, fear, and concern for her family following the disclosure of the results.
STANDARDIZED PATIENT SCRIPT
Opening the Consultation — Calm, mildly anxious
Body language: Relaxed posture, appropriate eye contact, occasional fidgeting. Tone: Conversational, optimistic, slightly nervous.
Name: “Jennifer Miller.”
DOB/Age: “June 15, 1976. I'm 50.”
Chief complaint: “I'm here to go over the results of my MRI from last week.”

Prior to Receiving the News — Increasingly concerned
Body language: Furrow eyebrows, stop smiling, lean forward. Tone: Questioning, apprehensive.
Physician indicates that the results are concerning: “Why? Did you find something?”
Physician hesitates to disclose the results: “Is there something you're not telling me?”

Upon Receiving the News — Shock and disbelief
Body language: Freeze momentarily, stare blankly, slowly shake head, pause before speaking. Tone: Quiet, hesitant, disbelieving.
Immediately following disclosure: “Wait… what?”
After a brief period of silence: “Are you sure? Could there have been a mistake?”
Once the diagnosis begins to register: “Am I going to die?”

Personal and Family Concerns — Tearful, emotionally vulnerable
Body language: Slump shoulders, wipe away tears, lower head, pause between sentences. Tone: Tearful, shaky, increasingly distressed.
After discussing the implications of the diagnosis: “What about my kids?”

SP Instructions: Allow natural pauses and silence. Adjust emotional intensity in response to the student's communication and empathy. Prioritize bolded phrases. Remain visibly affected by the diagnosis throughout the remainder of the encounter.
"""


def test_parse_difficult_news_script():
    draft = parse_script_deterministic(JENNIFER_SCRIPT)
    assert draft.encounter_type == "difficult_news"
    assert draft.patient_name == "Jennifer Miller"
    assert draft.patient_age == 50
    assert draft.patient_sex == "Female"
    assert draft.specialty == "Neurology"
    assert draft.setting == "Neurology Clinic"
    assert "results of my MRI" in draft.chief_complaint
    assert "lost her mother to a brain tumor" in draft.patient_background
    assert len(draft.script_stages) == 4
    assert "Opening the Consultation" in draft.script_stages[0]
    assert "Upon Receiving the News" in draft.script_stages[2]
    assert "Allow natural pauses and silence" in draft.sp_instructions


def test_voice_prompt_includes_sp_script_fields():
    draft = parse_script_deterministic(JENNIFER_SCRIPT)
    persona = Persona(
        case_id="bbn-mri-50f",
        patient=Patient(
            name=draft.patient_name,
            age=draft.patient_age,
            sex=draft.patient_sex.lower(),
            opening_line=draft.opening_line,
            personality=draft.demeanor,
        ),
        history=History(
            volunteered=[draft.chief_complaint],
            on_request=draft.history_on_request,
            never_volunteer=draft.private_worries,
            emotional_cues=draft.emotional_cues,
            background=draft.patient_background,
            script_stages=draft.script_stages,
            sp_instructions=draft.sp_instructions,
        ),
    )
    prompt = build_patient_prompt(persona)
    assert "Jennifer Miller" in prompt
    assert "lost her mother to a brain tumor" in prompt
    assert "Upon Receiving the News" in prompt
    assert "Allow natural pauses and silence" in prompt
    assert "Prioritize bolded phrases" not in prompt
    assert prompt.lower().count("what about my kids?") == 1

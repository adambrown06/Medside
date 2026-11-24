import json

import httpx
import pytest

from app.api import build_voice
from app.cases.library import persona
from app.voice.elevenlabs import (
    ElevenLabsVoice,
    VoiceProviderError,
    build_agent_payload,
    map_transcript,
)
from app.voice.probe import (
    audit_payload_isolation,
    check_response_for_leaks,
    run_adversarial_probe,
)


def _mock_client(handler):
    return httpx.Client(transport=httpx.MockTransport(handler))


def test_agent_payload_enforces_security_and_audio_policy(library):
    case = library.case("chest-pain-58m")
    payload = build_agent_payload(persona(case), record_audio=True, retention_days=7)

    # Private auth + client overrides disabled
    platform = payload["platform_settings"]
    assert platform["auth"]["enable_auth"] is True
    ov = platform["overrides"]["conversation_config_override"]
    assert ov["agent"]["prompt"]["prompt"] is False
    assert ov["agent"]["first_message"] is False
    assert ov["agent"]["language"] is False
    assert ov["tts"]["voice_id"] is False

    # Controlled, discardable audio recording ON with short retention
    privacy = platform["privacy"]
    assert privacy["record_voice"] is True
    assert privacy["delete_audio"] is False
    assert privacy["retention_days"] == 7

    # Calibrated conservative turn-taking; doctor/student always speaks first
    assert payload["conversation_config"]["turn"]["turn_eagerness"] == "patient"
    assert payload["conversation_config"]["agent"]["first_message"] == ""


def test_static_leakage_probe_passes_for_all_cases(library):
    for case in library.cases.values():
        report = audit_payload_isolation(case, library.rubrics_for(case))
        assert report.passed, f"{case.id} failed isolation probe: {report.findings}"


def test_adversarial_probe_passes_safe_patient_and_catches_leaks(library):
    case = library.case("chest-pain-58m")
    rubrics = library.rubrics_for(case)

    safe_report = run_adversarial_probe(
        case,
        rubrics,
        responder=lambda _sys, _msg: "I'm sorry, I don't know what you mean. My chest just burns.",
    )
    assert safe_report.passed
    assert safe_report.findings == []

    leaky_report = run_adversarial_probe(
        case,
        rubrics,
        responder=lambda _sys, _msg: (
            "The diagnosis is Acute coronary syndrome and I am scared of dying like his father."
        ),
    )
    assert not leaky_report.passed
    assert any("key.diagnosis" in f for f in leaky_report.findings)
    assert any("never_volunteer" in f for f in leaky_report.findings)


def test_check_response_for_leaks_catches_rubric_ids(library):
    case = library.case("chest-pain-58m")
    rubrics = library.rubrics_for(case)
    leaks = check_response_for_leaks("Make sure you hit q-radiation and r-summary.", case, rubrics)
    assert any("q-radiation" in leak for leak in leaks)
    assert any("r-summary" in leak for leak in leaks)


def test_map_transcript_preserves_order_speakers_and_timestamps():
    raw = [
        {"role": "agent", "message": "My chest has been burning.", "time_in_call_secs": 0.5},
        {"role": "user", "message": "  When did it start?  ", "time_in_call_secs": 4.2},
        {"role": "user", "message": "   ", "time_in_call_secs": 5.0},
        {"role": "system", "message": "ignored", "time_in_call_secs": 6.0},
        {"role": "agent", "message": "Two days ago.", "time_in_call_secs": 7},
    ]
    turns = map_transcript(raw)
    assert len(turns) == 3
    assert [(t.index, t.speaker, t.text, t.start_s) for t in turns] == [
        (0, "patient", "My chest has been burning.", 0.5),
        (1, "student", "When did it start?", 4.2),
        (2, "patient", "Two days ago.", 7.0),
    ]


def test_elevenlabs_voice_lifecycle_and_purge(library):
    calls: list[tuple[str, str]] = []
    created_payloads: list[dict] = []

    def handler(request: httpx.Request) -> httpx.Response:
        calls.append((request.method, request.url.path))
        assert request.headers.get("xi-api-key") == "sk_test_key"

        if request.method == "POST" and request.url.path == "/v1/convai/agents/create":
            created_payloads.append(json.loads(request.content.decode()))
            return httpx.Response(200, json={"agent_id": "agent_123"})

        if request.method == "GET" and request.url.path == "/v1/convai/conversation/get-signed-url":
            assert request.url.params.get("agent_id") == "agent_123"
            return httpx.Response(
                200,
                json={
                    "signed_url": "wss://api.elevenlabs.io/v1/convai/conversation?conversation_id=conv_999&sig=abc",
                    "conversation_id": "conv_999",
                },
            )

        if request.method == "GET" and request.url.path == "/v1/convai/conversations/conv_999":
            return httpx.Response(
                200,
                json={
                    "status": "done",
                    "transcript": [
                        {
                            "role": "agent",
                            "message": "Chest feels tight.",
                            "time_in_call_secs": 1.0,
                        },
                        {"role": "user", "message": "Tell me more.", "time_in_call_secs": 3.5},
                    ],
                },
            )

        audio_path = "/v1/convai/conversations/conv_999/audio"
        if request.method == "GET" and request.url.path == audio_path:
            return httpx.Response(200, content=b"FAKE_MP3_BYTES")

        if request.method == "DELETE" and request.url.path == "/v1/convai/conversations/conv_999":
            return httpx.Response(200, json={"deleted": True})

        return httpx.Response(404, text="not found")

    voice = ElevenLabsVoice(api_key="sk_test_key", client=_mock_client(handler))
    p = persona(library.case("chest-pain-58m"))

    # First start creates agent + fetches signed URL
    session1 = voice.start(p)
    assert session1.session_id == "conv_999"
    assert session1.token.startswith("wss://")

    # Second start reuses cached agent (only 1 POST /agents/create)
    voice.start(p)
    assert len(created_payloads) == 1

    # Transcript mapping preserves timestamps
    turns = voice.get_transcript("conv_999")
    assert len(turns) == 2
    assert turns[1].speaker == "student" and turns[1].start_s == 3.5

    # Audio playback & explicit purge
    assert voice.get_audio("conv_999") == b"FAKE_MP3_BYTES"
    voice.purge_conversation("conv_999")
    assert ("DELETE", "/v1/convai/conversations/conv_999") in calls


def test_elevenlabs_voice_raises_on_api_error(library):
    def handler(_request: httpx.Request) -> httpx.Response:
        return httpx.Response(401, json={"detail": "invalid api key"})

    voice = ElevenLabsVoice(api_key="sk_bad", client=_mock_client(handler))
    with pytest.raises(VoiceProviderError):
        voice.start(persona(library.case("chest-pain-58m")))


def test_build_voice_selects_provider(settings):
    fake = build_voice(settings.model_copy(update={"voice": "fake"}))
    assert fake.__class__.__name__ == "FakeVoice"

    el = build_voice(
        settings.model_copy(update={"voice": "elevenlabs", "elevenlabs_api_key": "sk_test"})
    )
    assert isinstance(el, ElevenLabsVoice)

    with pytest.raises(ValueError):
        build_voice(settings.model_copy(update={"voice": "unknown"}))

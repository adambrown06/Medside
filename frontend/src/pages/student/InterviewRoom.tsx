import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { ConversationProvider, useConversation } from "@elevenlabs/react";
import { getScenario, replyToStudent, type DialogueTurn } from "@/data/simulatorStore";
import { api } from "@/lib/api";

function formatClock(totalSec: number): string {
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

/**
 * Screen 4 — Interview.
 * Near-empty full-screen room: patient name, quiet state ("Listening" / "Speaking"),
 * live caption of most recent line, elapsed timer, and one primary control: "End interview".
 * Pause/Support sits as a small text link in the corner.
 */
function InterviewRoomInner() {
  const { caseId } = useParams<{ caseId: string }>();
  const location = useLocation();
  const navigate = useNavigate();
  const scenario = getScenario(caseId || "chest-pain-58m");

  const navState = (location.state as {
    mode?: "voice" | "text";
    consentResearch?: boolean;
    consentLicensing?: boolean;
  } | null) ?? { mode: "voice" };

  const [mode, setMode] = useState<"voice" | "text">(navState.mode ?? "voice");
  const [elapsed, setElapsed] = useState(0);
  const elapsedRef = useRef(0);
  const [paused, setPaused] = useState(false);
  const [turns, setTurns] = useState<DialogueTurn[]>([]);
  const [voiceState, setVoiceState] = useState<"Connecting" | "Listening" | "Speaking">(
    navState.mode === "text" ? "Listening" : "Connecting",
  );
  const [voiceError, setVoiceError] = useState("");
  const [draft, setDraft] = useState("");

  const conversation = useConversation({
    onConnect: () => {
      setVoiceState("Listening");
      setVoiceError("");
    },
    onDisconnect: () => {
      setVoiceState("Listening");
    },
    onMessage: (msg) => {
      const text = (msg.message || "").trim();
      if (!text) return;
      const speaker: "student" | "patient" = msg.source === "user" ? "student" : "patient";
      setTurns((prev) => [
        ...prev,
        { index: prev.length, speaker, time: formatClock(elapsedRef.current), text },
      ]);
    },
    onError: () => {
      setVoiceError("Voice connection is unavailable right now. You can continue by text.");
      setMode("text");
    },
  });

  const conversationRef = useRef(conversation);
  conversationRef.current = conversation;

  useEffect(() => {
    elapsedRef.current = elapsed;
  }, [elapsed]);

  useEffect(() => {
    if (paused) return;
    const id = window.setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [paused]);

  useEffect(() => {
    if (conversation.status === "connected") {
      setVoiceState(conversation.isSpeaking ? "Speaking" : "Listening");
    }
  }, [conversation.status, conversation.isSpeaking]);

  // Connect live ElevenLabs voice on mount when in voice mode
  useEffect(() => {
    if (mode !== "voice") return;
    let cancelled = false;
    const connect = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        stream.getTracks().forEach((t) => t.stop());
        const { signed_url } = await api.createVoiceSession(scenario.id, {
          version: "v1",
          practice: true,
          research: Boolean(navState.consentResearch),
          licensing: Boolean(navState.consentLicensing),
        });
        if (cancelled) return;
        if (!signed_url.startsWith("wss://")) {
          throw new Error("Voice unavailable");
        }
        await conversationRef.current.startSession({
          signedUrl: signed_url,
          connectionType: "websocket",
        });
      } catch {
        if (!cancelled) {
          setVoiceError("Voice connection is unavailable right now. You can continue by text.");
          setMode("text");
        }
      }
    };
    void connect();
    return () => {
      cancelled = true;
      if (conversationRef.current.status === "connected") {
        void conversationRef.current.endSession();
      }
    };
  }, [mode, scenario.id, navState.consentResearch, navState.consentLicensing]);

  const handleSendText = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = draft.trim();
    if (!cleaned) return;
    const time = formatClock(elapsed);
    setTurns((prev) => [...prev, { index: prev.length, speaker: "student", time, text: cleaned }]);
    setDraft("");
    setVoiceState("Speaking");
    window.setTimeout(() => {
      const reply = replyToStudent(scenario, cleaned);
      setTurns((prev) => [
        ...prev,
        { index: prev.length, speaker: "patient", time: formatClock(elapsedRef.current + 1), text: reply },
      ]);
      setVoiceState("Listening");
    }, 380);
  };

  const handleEnd = async () => {
    if (conversationRef.current.status === "connected") {
      try {
        await conversationRef.current.endSession();
      } catch {
        // ignore
      }
    }
    navigate(`/student/note/${scenario.id}`, {
      state: {
        turns,
        consentResearch: Boolean(navState.consentResearch),
        consentLicensing: Boolean(navState.consentLicensing),
      },
    });
  };

  const latestTurn = turns[turns.length - 1];

  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column" }}>
      {/* Minimal corner bar */}
      <div
        className="shell"
        style={{
          height: "64px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <span className="t-xs tabular">{formatClock(elapsed)}</span>
        <button
          type="button"
          className="text-link text-link-muted"
          style={{ fontSize: "var(--text-xs)" }}
          onClick={() => setPaused(true)}
        >
          Pause / Support
        </button>
      </div>

      {/* Near-empty center room */}
      <main
        className="shell page-enter"
        style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          alignItems: "center",
          textAlign: "center",
          paddingBottom: "var(--space-8)",
        }}
      >
        <div style={{ maxWidth: "600px", width: "100%" }}>
          <h1 className="t-xl" style={{ marginBottom: "var(--space-1)" }}>
            {scenario.patientName}
          </h1>
          <p
            className="t-xs"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "8px",
              marginBottom: "var(--space-6)",
            }}
          >
            <span
              className={`status-dot ${voiceState === "Speaking" ? "status-dot-accent" : "status-dot-muted"}`}
              aria-hidden="true"
            />
            {voiceState}
          </p>

          {/* Live caption of most recent line */}
          <div
            className="soft-fade"
            key={latestTurn ? latestTurn.index : "empty"}
            style={{
              minHeight: "88px",
              display: "flex",
              flexDirection: "column",
              justifyContent: "center",
              marginBottom: "var(--space-6)",
            }}
          >
            {latestTurn ? (
              <>
                <span className="t-xs" style={{ marginBottom: "6px" }}>
                  {latestTurn.speaker === "student" ? "You" : scenario.patientName}
                </span>
                <p className="t-base" style={{ marginInline: "auto" }}>
                  “{latestTurn.text}”
                </p>
              </>
            ) : (
              <p className="t-sm" style={{ color: "var(--ink-muted)", marginInline: "auto" }}>
                Greet {scenario.patientName} to begin the interview.
              </p>
            )}
          </div>

          {voiceError && (
            <p className="t-xs" style={{ color: "var(--amber)", marginBottom: "var(--space-3)", marginInline: "auto" }}>
              {voiceError}
            </p>
          )}

          {mode === "text" && (
            <form
              onSubmit={handleSendText}
              style={{
                display: "flex",
                gap: "12px",
                marginBottom: "var(--space-6)",
                textAlign: "left",
              }}
            >
              <input
                type="text"
                className="field"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Write what you would say to the patient"
                aria-label="Message to patient"
                autoFocus
              />
              <button type="submit" className="btn-primary">
                Send
              </button>
            </form>
          )}

          <button type="button" className="btn-primary" onClick={() => void handleEnd()}>
            End interview
          </button>
        </div>
      </main>

      {/* Calm Pause / Support dialog */}
      {paused && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pause-title"
          style={{
            position: "fixed",
            inset: 0,
            backgroundColor: "rgba(28, 27, 24, 0.35)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "var(--space-3)",
          }}
        >
          <div
            className="soft-fade"
            style={{
              backgroundColor: "var(--bg)",
              border: "1px solid var(--rule-strong)",
              padding: "var(--space-6)",
              maxWidth: "460px",
              width: "100%",
              boxShadow: "0 12px 32px rgba(28, 27, 24, 0.08)",
            }}
          >
            <h2 id="pause-title" className="t-lg" style={{ marginBottom: "var(--space-2)" }}>
              Session paused
            </h2>
            <p className="t-sm" style={{ color: "var(--ink-muted)", marginBottom: "var(--space-4)" }}>
              Take a moment whenever you need one. Leaving early carries no penalty. If you need
              support, contact your campus student wellness office or call or text 988.
            </p>
            <div style={{ display: "flex", alignItems: "center", gap: "var(--space-4)" }}>
              <button type="button" className="btn-primary" onClick={() => setPaused(false)}>
                Resume
              </button>
              <button
                type="button"
                className="text-link text-link-muted"
                onClick={() => navigate("/student/stations")}
              >
                Leave encounter
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function InterviewRoom() {
  return (
    <ConversationProvider>
      <InterviewRoomInner />
    </ConversationProvider>
  );
}

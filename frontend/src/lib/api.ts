/**
 * Minimal typed API client for the Clinical Reasoning Simulator backend.
 * Uses Vite's /api dev proxy (or VITE_API_BASE in production).
 */

const API_BASE = import.meta.env.VITE_API_BASE ?? "/api";

export interface Expectation {
  domain: string;
  text: string;
  counts: boolean;
}

export interface StudentView {
  state: string;
  scenario: string;
  expectations: Expectation[];
}

export interface ConsentChoice {
  version: string;
  practice: boolean;
  research?: boolean;
  licensing?: boolean;
}

export interface ClinicalNote {
  problem_representation: string;
  differential: string[];
  tests: string[];
  uncertainty: string;
}

export interface FacultyCaseSummary {
  id: string;
  title: string;
  status: "draft" | "approved";
}

export interface QueueItem {
  id: string;
  case: string;
  state: string;
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init.headers ?? {}),
    },
  });
  if (!res.ok) {
    const detail = await res.text();
    throw new Error(`${res.status}: ${detail}`);
  }
  return res.json() as Promise<T>;
}

export interface CustomPersonaPayload {
  case_id: string;
  patient: {
    name: string;
    age: number;
    sex: string;
    opening_line: string;
    personality: string;
    voice_id?: string | null;
  };
  history: {
    volunteered: string[];
    on_request: string[];
    never_volunteer: string[];
    emotional_cues: string[];
  };
}

export const api = {
  // Student endpoints
  createVoiceSession: (
    caseId: string,
    consent: ConsentChoice,
    customPersona?: CustomPersonaPayload,
  ) =>
    request<{ session_id: string; signed_url: string }>("/student/voice-session", {
      method: "POST",
      body: JSON.stringify({
        case_id: caseId,
        consent,
        custom_persona: customPersona ?? null,
      }),
    }),

  getStudentView: (encounterId: string, studentCode: string) =>
    request<StudentView>(`/student/${encounterId}`, {
      headers: { "X-Student-Code": studentCode },
    }),

  startEncounter: (encounterId: string, studentCode: string, choice: ConsentChoice) =>
    request<{ token: string }>(`/student/${encounterId}/start`, {
      method: "POST",
      headers: { "X-Student-Code": studentCode },
      body: JSON.stringify(choice),
    }),

  endCall: (encounterId: string, studentCode: string) =>
    request<{ state: string }>(`/student/${encounterId}/end`, {
      method: "POST",
      headers: { "X-Student-Code": studentCode },
    }),

  submitNote: (encounterId: string, studentCode: string, note: ClinicalNote) =>
    request<{ state: string }>(`/student/${encounterId}/note`, {
      method: "POST",
      headers: { "X-Student-Code": studentCode },
      body: JSON.stringify(note),
    }),

  // Faculty endpoints
  listCases: (facultyCode: string) =>
    request<FacultyCaseSummary[]>("/faculty/cases", {
      headers: { "X-Faculty-Code": facultyCode },
    }),

  listQueue: (facultyCode: string, state = "in_review") =>
    request<QueueItem[]>(`/faculty/encounters?state=${encodeURIComponent(state)}`, {
      headers: { "X-Faculty-Code": facultyCode },
    }),
};

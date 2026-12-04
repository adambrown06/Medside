/**
 * Typed API client for Medside backend (FastAPI).
 * Uses Vite's /api dev proxy locally, or same-origin / VITE_API_BASE in production.
 */

const API_BASE =
  import.meta.env.VITE_API_BASE ?? (import.meta.env.DEV ? "/api" : "");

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
    background?: string;
    script_stages?: string[];
    sp_instructions?: string;
  };
}

function authHeader(role: "student" | "faculty"): Record<string, string> {
  const token = sessionStorage.getItem(
    role === "faculty" ? "crs_faculty_token" : "crs_student_token",
  );
  return token ? { Authorization: `Bearer ${token}` } : {};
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

export const api = {
  // --- Auth ---
  loginStudent: (studentId: string, cohort: string) =>
    request<{ token: string; student_id: string; cohort: string }>("/auth/student", {
      method: "POST",
      body: JSON.stringify({ student_id: studentId, cohort }),
    }),

  loginFaculty: (facultyId: string, facultyCode: string) =>
    request<{ token: string; faculty_id: string }>("/auth/faculty", {
      method: "POST",
      body: JSON.stringify({ faculty_id: facultyId, faculty_code: facultyCode }),
    }),

  // --- Student ---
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

  submitStudentEncounter: (payload: {
    case_id: string;
    consent: ConsentChoice;
    turns: Array<{ index: number; speaker: "student" | "patient"; text: string; start_s: number }>;
    note: ClinicalNote;
    voice_session_id?: string | null;
  }) =>
    request<{ id: string; state: string }>("/student/encounters/submit", {
      method: "POST",
      headers: authHeader("student"),
      body: JSON.stringify(payload),
    }),

  // --- Faculty ---
  parseCaseScript: (script: string) =>
    request<{
      title: string;
      encounter_type: "diagnostic" | "difficult_news";
      specialty: string;
      setting: string;
      duration_min: number;
      patient_name: string;
      patient_age: number;
      patient_sex: string;
      demeanor: string;
      chief_complaint: string;
      opening_line: string;
      intake_note: string;
      medications: string;
      allergies: string;
      pre_visit_result: string;
      patient_background: string;
      script_stages: string[];
      history_on_request: string[];
      private_worries: string[];
      emotional_cues: string[];
      sp_instructions: string;
      primary_diagnosis: string;
      red_flags: string;
    }>("/faculty/cases/parse-script", {
      method: "POST",
      headers: authHeader("faculty"),
      body: JSON.stringify({ script }),
    }),

  createFacultyCase: (casePayload: Record<string, unknown>) =>
    request<{ id: string; title: string; created_by: string }>("/faculty/cases", {
      method: "POST",
      headers: authHeader("faculty"),
      body: JSON.stringify(casePayload),
    }),

  gradeEncounter: (payload: {
    case_title: string;
    student_id: string;
    transcript: Array<{ index: number; speaker: string; text: string; start_sec: number }>;
    note: ClinicalNote;
    items: Array<{ id: string; domain: string; criterion: string; source: "transcript" | "note" }>;
  }) =>
    request<{
      graded_by: string;
      items: Array<{
        id: string;
        aiStatus: "met" | "not_found" | "flagged";
        turnIndex?: number | null;
        timeSec?: number | null;
        quote?: string | null;
        rationale: string;
      }>;
      suggestedBand: string;
      suggestedGrade: string;
      transcriptSummary: string;
      overallFeedback: string;
    }>("/encounters/grade", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  releaseReview: (encounterId: string, decision: Record<string, unknown>) =>
    request<{ state: string }>(`/faculty/encounters/${encounterId}/review`, {
      method: "POST",
      headers: authHeader("faculty"),
      body: JSON.stringify(decision),
    }),

  fetchAudioBlobUrl: async (encounterId: string): Promise<string | null> => {
    const res = await fetch(`${API_BASE}/faculty/encounters/${encounterId}/audio`, {
      headers: authHeader("faculty"),
    });
    if (!res.ok) return null;
    const blob = await res.blob();
    return URL.createObjectURL(blob);
  },

  purgeAudio: (encounterId: string) =>
    request<{ purged: boolean; audio_purged_at: string }>(
      `/faculty/encounters/${encounterId}/audio`,
      {
        method: "DELETE",
        headers: authHeader("faculty"),
      },
    ),
};

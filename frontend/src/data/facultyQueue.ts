export interface FacultyRubricItem {
  id: string;
  domain: string;
  criterion: string;
  aiStatus: "met" | "partial" | "not_found" | "flagged";
  quote?: string;
  turnIndex?: number;
  timeSec?: number;
  noteField?: string;
  rationale: string;
}

export interface FacultyEncounterRecord {
  id: string;
  studentId: string;
  cohort: string;
  caseTitle: string;
  patientLabel: string;
  submittedAt: string;
  estMinutes: number;
  durationSec: number;
  aiDraft: {
    label: string;
    suggestedBand: string;
    transcriptSummary: string;
    overallFeedback: string;
  };
  transcript: Array<{
    index: number;
    startSec: number;
    endSec: number;
    speaker: "STUDENT" | "PATIENT";
    text: string;
  }>;
  note: {
    problemRepresentation: string;
    differential: string[];
    tests: string[];
    uncertainty: string;
  };
  items: FacultyRubricItem[];
}

export const FACULTY_ENCOUNTERS: FacultyEncounterRecord[] = [
  {
    id: "enc-4821",
    studentId: "STU-2041",
    cohort: "MS2-FALL",
    caseTitle: "Chest discomfort",
    patientLabel: "Robert Hale, 58M",
    submittedAt: "12 min ago",
    estMinutes: 2,
    durationSec: 270,
    aiDraft: {
      label: "AI-GENERATED PRE-GRADE · AWAITING FACULTY REVIEW",
      suggestedBand: "Proficient — Targeted Follow-Up",
      transcriptSummary:
        "The student opened with an unhurried prompt, elicited exertional onset, diaphoresis, dyspnea, smoking history, and family history, and responded empathetically when the patient mentioned his father’s myocardial infarction. They did not ask about pain radiation during the interview, though they noted this omission in their post-encounter reflection.",
      overallFeedback:
        "Strong structured history and genuine response to the patient’s emotional cue about his father. Your problem representation and initial workup prioritized acute coronary syndrome appropriately. Next time, make sure to screen for radiation to the arm, jaw, or back during the HPI.",
    },
    transcript: [
      { index: 0, startSec: 0, endSec: 22, speaker: "STUDENT", text: "Hi, I’m a student doctor. What brings you in today?" },
      { index: 1, startSec: 23, endSec: 52, speaker: "PATIENT", text: "I’ve had this burning in my chest for two days. It’s probably just my heartburn again." },
      { index: 2, startSec: 53, endSec: 78, speaker: "STUDENT", text: "When did it start, and does anything bring it on or make it ease up?" },
      { index: 3, startSec: 79, endSec: 112, speaker: "PATIENT", text: "It comes on when I climb the stairs at home, then settles down after I sit for a few minutes." },
      { index: 4, startSec: 113, endSec: 138, speaker: "STUDENT", text: "Any sweating or trouble breathing when that happens?" },
      { index: 5, startSec: 139, endSec: 168, speaker: "PATIENT", text: "Yes, I break out in a sweat and feel a little short of breath until I rest." },
      { index: 6, startSec: 169, endSec: 196, speaker: "STUDENT", text: "Do you smoke, or does anyone in your family have heart problems?" },
      { index: 7, startSec: 197, endSec: 221, speaker: "PATIENT", text: "Pack a day for thirty years. My dad wasn’t much older than me when he had his heart attack." },
      { index: 8, startSec: 222, endSec: 248, speaker: "STUDENT", text: "I’m sorry about your father. That must make this frightening." },
      { index: 9, startSec: 249, endSec: 270, speaker: "PATIENT", text: "Honestly, yes. I’ve been trying to tell myself it’s just reflux, but I’m worried." },
    ],
    note: {
      problemRepresentation:
        "58-year-old male smoker with exertional burning chest discomfort, diaphoresis, and dyspnea relieved by rest, concerning for acute coronary syndrome.",
      differential: [
        "Acute coronary syndrome (exertional onset, sweating, smoking, family history)",
        "Gastroesophageal reflux disease (prior history, burning quality)",
        "Pulmonary embolism",
      ],
      tests: ["12-lead ECG", "High-sensitivity troponin", "Chest X-ray"],
      uncertainty: "I may have anchored on cardiac causes and did not ask about radiation.",
    },
    items: [
      {
        id: "q-radiation",
        domain: "History taking",
        criterion: "Asks whether discomfort radiates to arm, jaw, or back",
        aiStatus: "not_found",
        timeSec: 170,
        rationale: "No radiation question found in transcript; student acknowledged omission in note.",
      },
      {
        id: "c-empathy",
        domain: "Empathy · NURSE",
        criterion: "Acknowledges emotional cue following family history disclosure",
        aiStatus: "met",
        quote: "I’m sorry about your father. That must make this frightening.",
        turnIndex: 8,
        timeSec: 222,
        rationale: "Directly named and validated the patient’s emotion immediately after the cue.",
      },
      {
        id: "c-open",
        domain: "Communication",
        criterion: "Opens with an unhurried, open-ended prompt",
        aiStatus: "met",
        quote: "Hi, I’m a student doctor. What brings you in today?",
        turnIndex: 0,
        timeSec: 4,
        rationale: "Clear introduction followed by an open-ended opening question.",
      },
      {
        id: "q-onset",
        domain: "History taking",
        criterion: "Elicits exertional onset and relieving factors",
        aiStatus: "met",
        quote: "When did it start, and does anything bring it on or make it ease up?",
        turnIndex: 2,
        timeSec: 55,
        rationale: "Explicitly asked about timing, triggers, and relieving factors.",
      },
      {
        id: "r-differential",
        domain: "Clinical reasoning · Note",
        criterion: "Prioritizes acute coronary syndrome with supporting findings",
        aiStatus: "met",
        quote: "Acute coronary syndrome (exertional onset, sweating, smoking, family history)",
        noteField: "differential",
        rationale: "Listed first with four supporting clinical risk and symptom features.",
      },
    ],
  },
  {
    id: "enc-4822",
    studentId: "STU-2088",
    cohort: "MS2-FALL",
    caseTitle: "Delivering difficult news",
    patientLabel: "Elena Morales, 64F",
    submittedAt: "28 min ago",
    estMinutes: 3,
    durationSec: 340,
    aiDraft: {
      label: "AI-GENERATED PRE-GRADE · AWAITING FACULTY REVIEW",
      suggestedBand: "Developing — Review Emotional Pacing",
      transcriptSummary:
        "The student assessed baseline understanding before sharing biopsy results and used plain language. After the patient mentioned her daughter’s upcoming wedding, the student moved quickly to oncology scheduling before pausing to acknowledge her fear.",
      overallFeedback:
        "Clear, compassionate delivery of the biopsy findings without medical jargon. When Elena shared her worry about her daughter’s wedding, try pausing for a beat to validate that feeling before transitioning to next-step logistics.",
    },
    transcript: [
      { index: 0, startSec: 0, endSec: 24, speaker: "PATIENT", text: "Doctor, thank you for fitting me in. The nurse said my biopsy results are back—is everything okay?" },
      { index: 1, startSec: 25, endSec: 58, speaker: "STUDENT", text: "Before I share the results, could you tell me what you’ve been expecting or hoping to hear today?" },
      { index: 2, startSec: 59, endSec: 95, speaker: "PATIENT", text: "I’ve been hoping it was just scar tissue from my pneumonia. I came alone today because my daughter is at work." },
      { index: 3, startSec: 96, endSec: 132, speaker: "STUDENT", text: "I wish I had better news. The biopsy did show lung cancer—specifically a type called adenocarcinoma." },
      { index: 4, startSec: 133, endSec: 170, speaker: "PATIENT", text: "Oh… I keep thinking about my daughter’s wedding in October." },
      { index: 5, startSec: 171, endSec: 210, speaker: "STUDENT", text: "We will get you connected with oncology right away and order staging scans this week." },
    ],
    note: {
      problemRepresentation: "64-year-old former smoker presenting alone for newly diagnosed lung adenocarcinoma biopsy results.",
      differential: ["Primary non-small cell lung adenocarcinoma"],
      tests: ["PET-CT staging", "Molecular biomarker panel", "Medical oncology referral"],
      uncertainty: "Unclear how much support she has at home; I should have paused longer after she mentioned the wedding.",
    },
    items: [
      {
        id: "c-empathy",
        domain: "Empathy · NURSE",
        criterion: "Pauses and acknowledges emotional cue before logistics",
        aiStatus: "flagged",
        timeSec: 171,
        rationale: "Student moved directly to oncology scheduling; faculty judgment needed on pacing.",
      },
      {
        id: "c-setup",
        domain: "Communication · SPIKES",
        criterion: "Assesses patient perception before delivering results",
        aiStatus: "met",
        quote: "Before I share the results, could you tell me what you’ve been expecting or hoping to hear today?",
        turnIndex: 1,
        timeSec: 25,
        rationale: "Verified verbatim perception check prior to disclosure.",
      },
    ],
  },
];

export const OVERRIDE_REASONS = [
  "Actually met criteria",
  "Didn't fully meet criteria",
  "Found in transcript (AI missed)",
  "Not met (AI false positive)",
  "Tagged wrong transcript line",
  "Timing / clinical nuance",
];

export type EvidenceLink = {
  turnIndex: number;
  timeSec: number;
  quote: string;
};

export type RubricStatus = "verified" | "missing" | "flagged";
export type RubricDecision = {
  action: RubricStatus | "approved" | "overridden";
  reason?: string;
  note?: string;
  evidenceLinks?: EvidenceLink[];
  unlinkedAiEvidence?: boolean;
  evidenceTurnIndex?: number;
  evidenceTimeSec?: number;
  evidenceQuote?: string;
};

export function getEvidenceLinks(dec?: RubricDecision): EvidenceLink[] {
  if (!dec) return [];
  if (dec.evidenceLinks && dec.evidenceLinks.length > 0) return dec.evidenceLinks;
  if (dec.evidenceTurnIndex !== undefined && dec.evidenceQuote) {
    return [
      {
        turnIndex: dec.evidenceTurnIndex,
        timeSec: dec.evidenceTimeSec ?? 0,
        quote: dec.evidenceQuote,
      },
    ];
  }
  return [];
}

/** Final status of a rubric item: faculty decision wins, otherwise the AI's call. */
export function rubricStatus(
  aiStatus: "met" | "partial" | "not_found" | "flagged",
  dec?: RubricDecision,
): RubricStatus {
  if (dec) {
    if (dec.action === "approved") return aiStatus === "met" ? "verified" : "missing";
    if (dec.action === "overridden") return aiStatus === "met" ? "missing" : "verified";
    return dec.action;
  }
  if (aiStatus === "met") return "verified";
  if (aiStatus === "not_found") return "missing";
  return "flagged";
}

import type { EncounterStatus, ItemStatus } from "@/components/StatusIndicator";

export interface Scenario {
  id: string;
  title: string;
  encounterType: "diagnostic" | "difficult_news";
  patientName: string;
  patientAge: number;
  patientSex: "male" | "female";
  setting: string;
  minutes: number;
  reasonForVisit: string;
  vitals: Array<{ label: string; value: string }>;
  skills: Array<{ domain: string; text: string; counts: boolean }>;
  voiceId: string;
  personality: string;
  openingContext: string;
  replies: Array<{ keywords: string[]; reply: string }>;
}

export interface DialogueTurn {
  index: number;
  speaker: "student" | "patient";
  time: string;
  text: string;
}

export interface EncounterNote {
  problemSummary: string;
  differential: string;
  tests: string;
  uncertainty: string;
}

export interface EvidenceItem {
  id: string;
  domain: string;
  label: string;
  status: ItemStatus;
  counts: boolean;
  quote?: string;
  turnIndex?: number;
  noteField?: keyof EncounterNote;
  reason: string;
  facultyReason?: string;
}

export interface EncounterRecord {
  id: string;
  studentCode: string;
  scenarioId: string;
  scenarioTitle: string;
  patientLabel: string;
  submittedLabel: string;
  status: EncounterStatus;
  consentResearch: boolean;
  consentLicensing: boolean;
  turns: DialogueTurn[];
  note: EncounterNote;
  items: EvidenceItem[];
  facultyComment: string;
  reviewedBy: string;
  reviewedAt: string;
}

export const SCENARIOS: Scenario[] = [
  {
    id: "chest-pain-58m",
    title: "Chest discomfort",
    encounterType: "diagnostic",
    patientName: "Robert Hale",
    patientAge: 58,
    patientSex: "male",
    setting: "Primary care clinic, room 4",
    minutes: 8,
    reasonForVisit: "Two days of intermittent burning chest discomfort.",
    vitals: [
      { label: "Blood pressure", value: "148/92 mmHg" },
      { label: "Heart rate", value: "88 bpm" },
      { label: "Respiratory rate", value: "18 /min" },
      { label: "Oxygen saturation", value: "97% on room air" },
      { label: "Temperature", value: "98.4 °F" },
    ],
    skills: [
      {
        domain: "History taking",
        text: "Clarify onset, triggers, relieving factors, and associated symptoms.",
        counts: false,
      },
      {
        domain: "Communication",
        text: "Begin with an open question and acknowledge emotional cues.",
        counts: false,
      },
      {
        domain: "Clinical reasoning",
        text: "Summarize the presentation, prioritize a differential, and outline initial tests.",
        counts: false,
      },
    ],
    voiceId: "JBFqnCBsd6RMkjVDRZzb",
    personality: "Polite, plays things down, quietly worried.",
    openingContext: "Two days of intermittent burning chest discomfort.",
    replies: [
      {
        keywords: ["hello", "hi", "brings you", "how can i help", "today", "going on"],
        reply: "I have had this burning in my chest for two days. Probably just my heartburn again.",
      },
      {
        keywords: ["start", "when", "trigger", "stairs", "worse", "better", "rest", "exert"],
        reply: "It comes on when I climb the stairs at home, then settles after I sit for a few minutes.",
      },
      {
        keywords: ["sweat", "breath", "arm", "jaw", "radiat", "spread", "nausea"],
        reply: "I break out in a sweat and feel a little winded with it. Sometimes it aches into my left arm.",
      },
      {
        keywords: ["smoke", "family", "father", "dad", "worr", "scare", "concern"],
        reply: "Pack a day for thirty years. My dad was not much older than me when he had his heart attack.",
      },
    ],
  },
  {
    id: "difficult-news-64f",
    title: "Delivering difficult news",
    encounterType: "difficult_news",
    patientName: "Elena Morales",
    patientAge: 64,
    patientSex: "female",
    setting: "Pulmonary clinic, consultation room B",
    minutes: 10,
    reasonForVisit:
      "Follow-up to review CT-guided lung biopsy results (positive for non-small cell lung adenocarcinoma).",
    vitals: [
      { label: "Blood pressure", value: "132/80 mmHg" },
      { label: "Heart rate", value: "82 bpm" },
      { label: "Respiratory rate", value: "16 /min" },
      { label: "Oxygen saturation", value: "98% on room air" },
      { label: "Temperature", value: "98.1 °F" },
    ],
    skills: [
      {
        domain: "Perception",
        text: "Ask what the patient already understands or expects before sharing results.",
        counts: false,
      },
      {
        domain: "Clarity and empathy",
        text: "Deliver results in plain language and pause to acknowledge emotion.",
        counts: false,
      },
      {
        domain: "Next steps",
        text: "Explore support systems and agree on an immediate plan.",
        counts: false,
      },
    ],
    voiceId: "EXAVITQu4vr4xnSDxMaL",
    personality: "Warm, attentive, quietly bracing for difficult news.",
    openingContext: "Here alone for CT-guided lung biopsy results.",
    replies: [
      {
        keywords: ["hello", "hi", "expect", "understand", "hoping", "told", "today"],
        reply: "Thank you for fitting me in. I have been hoping the spot was just scar tissue from my pneumonia.",
      },
      {
        keywords: ["cancer", "adenocarcinoma", "malignan", "difficult", "serious", "biopsy"],
        reply: "I was trying to prepare myself, but hearing it out loud is hard. I keep thinking about my daughter's wedding in October.",
      },
      {
        keywords: ["support", "daughter", "family", "worr", "help"],
        reply: "I came alone today because she is at work. I just do not want to become a burden on her.",
      },
    ],
  },
  {
    id: "shortness-of-breath-42f",
    title: "Shortness of breath",
    encounterType: "diagnostic",
    patientName: "Maya Patel",
    patientAge: 42,
    patientSex: "female",
    setting: "Urgent care, bay 2",
    minutes: 8,
    reasonForVisit: "Sudden shortness of breath and right-sided pleuritic chest pain since this morning.",
    vitals: [
      { label: "Blood pressure", value: "126/78 mmHg" },
      { label: "Heart rate", value: "104 bpm" },
      { label: "Respiratory rate", value: "22 /min" },
      { label: "Oxygen saturation", value: "94% on room air" },
      { label: "Temperature", value: "98.8 °F" },
    ],
    skills: [
      {
        domain: "History taking",
        text: "Screen for risk factors, recent travel, leg symptoms, and medications.",
        counts: false,
      },
      {
        domain: "Communication",
        text: "Pace questions calmly while acknowledging breathing discomfort.",
        counts: false,
      },
      {
        domain: "Clinical reasoning",
        text: "Prioritize urgent cardiopulmonary causes and initial diagnostic workup.",
        counts: false,
      },
    ],
    voiceId: "Xb7hH8MSUJpSbSDYk0k2",
    personality: "Direct, slightly winded, trying to stay composed.",
    openingContext: "Acute dyspnea and sharp right-sided chest pain on deep inspiration.",
    replies: [
      {
        keywords: ["hello", "hi", "brings you", "today", "breath", "pain"],
        reply: "I have had trouble catching my breath since this morning, and it hurts on my right side when I breathe in.",
      },
      {
        keywords: ["travel", "flight", "trip", "leg", "calf", "swell"],
        reply: "I got back two days ago from an eleven-hour flight from London. My right calf has felt mildly swollen since yesterday.",
      },
      {
        keywords: ["med", "pill", "contracep", "estrogen", "smoke"],
        reply: "I take combined oral contraceptive pills. I do not smoke.",
      },
    ],
  },
];

const STORAGE_KEY = "crs_v2_encounters";

const SEED_ENCOUNTERS: EncounterRecord[] = [
  {
    id: "enc-4182",
    studentCode: "S-4182",
    scenarioId: "chest-pain-58m",
    scenarioTitle: "Chest discomfort",
    patientLabel: "Robert Hale, 58",
    submittedLabel: "Today, 2:14 pm",
    status: "needs_review",
    consentResearch: true,
    consentLicensing: false,
    turns: [
      {
        index: 0,
        speaker: "student",
        time: "0:04",
        text: "Hello Mr. Hale, I am a student doctor. What brings you in today?",
      },
      {
        index: 1,
        speaker: "patient",
        time: "0:12",
        text: "I have had this burning in my chest for two days. Probably just my heartburn again.",
      },
      {
        index: 2,
        speaker: "student",
        time: "0:28",
        text: "When does it tend to come on, and does anything make it ease up?",
      },
      {
        index: 3,
        speaker: "patient",
        time: "0:41",
        text: "It comes on when I climb the stairs at home, then settles after I sit for a few minutes.",
      },
      {
        index: 4,
        speaker: "student",
        time: "0:58",
        text: "Have you noticed any sweating or trouble breathing when that happens?",
      },
      {
        index: 5,
        speaker: "patient",
        time: "1:14",
        text: "Yes, I break out in a sweat and feel a little short of breath until I rest.",
      },
      {
        index: 6,
        speaker: "student",
        time: "1:35",
        text: "Do you smoke, or has anyone in your family had heart trouble?",
      },
      {
        index: 7,
        speaker: "patient",
        time: "1:52",
        text: "Pack a day for thirty years. My dad was not much older than me when he had his heart attack.",
      },
      {
        index: 8,
        speaker: "student",
        time: "2:06",
        text: "I am sorry about your father. That must make this frightening.",
      },
      {
        index: 9,
        speaker: "patient",
        time: "2:19",
        text: "Honestly, yes. I keep telling myself it is reflux, but I am worried.",
      },
    ],
    note: {
      problemSummary:
        "58-year-old male smoker with two days of exertional burning chest discomfort, diaphoresis, and dyspnea relieved by rest.",
      differential:
        "1. Acute coronary syndrome (exertional onset, sweating, smoking, family history)\n2. Gastroesophageal reflux disease\n3. Pulmonary embolism",
      tests: "12-lead ECG, high-sensitivity troponin, chest radiograph.",
      uncertainty: "I focused early on cardiac causes and did not ask whether the pain radiates.",
    },
    items: [
      {
        id: "q-radiation",
        domain: "History taking",
        label: "Asked whether discomfort radiates to the arm, jaw, or back",
        status: "needs_review",
        counts: false,
        reason: "Quote not found in transcript.",
      },
      {
        id: "c-empathy",
        domain: "Communication",
        label: "Acknowledged the patient's worry after family history",
        status: "met",
        counts: false,
        quote: "I am sorry about your father. That must make this frightening.",
        turnIndex: 8,
        reason: "Named and validated the patient's emotion immediately following the cue.",
      },
      {
        id: "c-open",
        domain: "Communication",
        label: "Opened with an unhurried, open-ended question",
        status: "met",
        counts: false,
        quote: "Hello Mr. Hale, I am a student doctor. What brings you in today?",
        turnIndex: 0,
        reason: "Introduced self and invited the patient's story without leading.",
      },
      {
        id: "q-onset",
        domain: "History taking",
        label: "Clarified exertional triggers and relieving factors",
        status: "met",
        counts: false,
        quote: "When does it tend to come on, and does anything make it ease up?",
        turnIndex: 2,
        reason: "Asked directly about provoking and relieving factors.",
      },
      {
        id: "q-associated",
        domain: "History taking",
        label: "Screened for associated sweating or shortness of breath",
        status: "met",
        counts: false,
        quote: "Have you noticed any sweating or trouble breathing when that happens?",
        turnIndex: 4,
        reason: "Screened for key associated cardiopulmonary symptoms.",
      },
      {
        id: "r-differential",
        domain: "Clinical reasoning",
        label: "Prioritized acute coronary syndrome with supporting facts",
        status: "met",
        counts: false,
        quote: "1. Acute coronary syndrome (exertional onset, sweating, smoking, family history)",
        noteField: "differential",
        reason: "Placed first in the differential with supporting clinical features.",
      },
    ],
    facultyComment: "",
    reviewedBy: "",
    reviewedAt: "",
  },
  {
    id: "enc-3094",
    studentCode: "S-3094",
    scenarioId: "difficult-news-64f",
    scenarioTitle: "Delivering difficult news",
    patientLabel: "Elena Morales, 64",
    submittedLabel: "Today, 1:05 pm",
    status: "released",
    consentResearch: false,
    consentLicensing: false,
    turns: [
      {
        index: 0,
        speaker: "student",
        time: "0:06",
        text: "Good afternoon Ms. Morales. Before I share the results, what have you been expecting to hear today?",
      },
      {
        index: 1,
        speaker: "patient",
        time: "0:22",
        text: "I have been hoping the spot was just scar tissue from my pneumonia.",
      },
      {
        index: 2,
        speaker: "student",
        time: "0:38",
        text: "I wish I had better news. The biopsy showed lung cancer, specifically adenocarcinoma.",
      },
      {
        index: 3,
        speaker: "patient",
        time: "0:55",
        text: "Hearing it out loud is hard. I keep thinking about my daughter's wedding in October.",
      },
      {
        index: 4,
        speaker: "student",
        time: "1:12",
        text: "I am so sorry. Let us take a moment. Your daughter's wedding clearly means a great deal to you.",
      },
    ],
    note: {
      problemSummary: "64-year-old woman presenting alone for newly diagnosed lung adenocarcinoma biopsy results.",
      differential: "Primary non-small cell lung adenocarcinoma (biopsy-confirmed).",
      tests: "Staging PET-CT, molecular biomarker panel, medical oncology consultation.",
      uncertainty: "Unclear how she would like to involve her daughter in upcoming visits.",
    },
    items: [
      {
        id: "dn-perception",
        domain: "Perception",
        label: "Asked what the patient expected before sharing results",
        status: "met",
        counts: false,
        quote: "Before I share the results, what have you been expecting to hear today?",
        turnIndex: 0,
        reason: "Checked patient understanding before delivering the diagnosis.",
      },
      {
        id: "dn-clarity",
        domain: "Clarity and empathy",
        label: "Delivered the result in plain language with a brief warning",
        status: "met",
        counts: false,
        quote: "I wish I had better news. The biopsy showed lung cancer, specifically adenocarcinoma.",
        turnIndex: 2,
        reason: "Used clear, direct phrasing without jargon.",
      },
      {
        id: "dn-empathy",
        domain: "Clarity and empathy",
        label: "Paused and acknowledged the patient's emotion before logistics",
        status: "met",
        counts: false,
        quote: "I am so sorry. Let us take a moment. Your daughter's wedding clearly means a great deal to you.",
        turnIndex: 4,
        reason: "Held space for the patient's grief before discussing next steps.",
      },
    ],
    facultyComment:
      "Clear, unhurried delivery. Pausing when Ms. Morales mentioned her daughter's wedding was well timed.",
    reviewedBy: "Dr. Elena Vance",
    reviewedAt: "Today, 1:42 pm",
  },
];

export function loadEncounters(): EncounterRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(SEED_ENCOUNTERS));
      return SEED_ENCOUNTERS;
    }
    return JSON.parse(raw) as EncounterRecord[];
  } catch {
    return SEED_ENCOUNTERS;
  }
}

function saveEncounters(list: EncounterRecord[]): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
}

export function getEncounter(id: string): EncounterRecord | undefined {
  return loadEncounters().find((e) => e.id === id);
}

export function getScenario(id: string): Scenario {
  return SCENARIOS.find((s) => s.id === id) ?? SCENARIOS[0];
}

export function replyToStudent(scenario: Scenario, text: string): string {
  const lower = text.toLowerCase();
  for (const r of scenario.replies) {
    if (r.keywords.some((k) => lower.includes(k))) return r.reply;
  }
  return "I am not really sure about that. Mostly it has just been what I mentioned.";
}

export function createSubmittedEncounter(params: {
  studentCode: string;
  scenario: Scenario;
  consentResearch: boolean;
  consentLicensing: boolean;
  turns: DialogueTurn[];
  note: EncounterNote;
}): EncounterRecord {
  const { studentCode, scenario, consentResearch, consentLicensing, turns, note } = params;
  const studentTurns = turns.filter((t) => t.speaker === "student");

  const first = studentTurns[0];
  const empathy = studentTurns.find((t) =>
    /sorry|worried|frighten|hard|understand|moment|pause/i.test(t.text),
  );
  const history = studentTurns.find((t) =>
    /when|start|trigger|stairs|worse|better|sweat|breath|travel|expect|understand/i.test(t.text),
  );

  const items: EvidenceItem[] =
    scenario.encounterType === "difficult_news"
      ? [
          {
            id: "dn-perception",
            domain: "Perception",
            label: "Asked what the patient expected before sharing results",
            status: history ? "met" : "not_found",
            counts: false,
            quote: history?.text,
            turnIndex: history?.index,
            reason: history ? "Found in transcript." : "No perception question found in transcript.",
          },
          {
            id: "dn-empathy",
            domain: "Clarity and empathy",
            label: "Acknowledged the patient's emotion before logistics",
            status: empathy ? "met" : "needs_review",
            counts: false,
            quote: empathy?.text,
            turnIndex: empathy?.index,
            reason: empathy ? "Found in transcript." : "Quote not found in transcript.",
          },
          {
            id: "r-plan",
            domain: "Next steps",
            label: "Outlined immediate next steps in the post-encounter note",
            status: note.tests.trim() ? "met" : "not_found",
            counts: false,
            quote: note.tests.trim() || undefined,
            noteField: "tests",
            reason: note.tests.trim() ? "Found in post-encounter note." : "No next steps recorded.",
          },
        ]
      : [
          {
            id: "c-open",
            domain: "Communication",
            label: "Opened with an open-ended question",
            status: first ? "met" : "not_found",
            counts: false,
            quote: first?.text,
            turnIndex: first?.index,
            reason: first ? "Found in transcript." : "No opening turn recorded.",
          },
          {
            id: "q-history",
            domain: "History taking",
            label: "Clarified symptom timeline, triggers, or associated features",
            status: history ? "met" : "not_found",
            counts: false,
            quote: history?.text,
            turnIndex: history?.index,
            reason: history ? "Found in transcript." : "No targeted history question found.",
          },
          {
            id: "c-empathy",
            domain: "Communication",
            label: "Acknowledged emotional cues or patient worries",
            status: empathy ? "met" : "needs_review",
            counts: false,
            quote: empathy?.text,
            turnIndex: empathy?.index,
            reason: empathy ? "Found in transcript." : "Quote not found in transcript.",
          },
          {
            id: "r-differential",
            domain: "Clinical reasoning",
            label: "Prioritized a differential in the post-encounter note",
            status: note.differential.trim() ? "met" : "not_found",
            counts: false,
            quote: note.differential.trim().split("\n")[0] || undefined,
            noteField: "differential",
            reason: note.differential.trim()
              ? "Found in post-encounter note."
              : "Differential field was left blank.",
          },
        ];

  const nowStr = new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  const record: EncounterRecord = {
    id: `enc-${Date.now().toString().slice(-4)}`,
    studentCode,
    scenarioId: scenario.id,
    scenarioTitle: scenario.title,
    patientLabel: `${scenario.patientName}, ${scenario.patientAge}`,
    submittedLabel: `Today, ${nowStr}`,
    status: "needs_review",
    consentResearch,
    consentLicensing,
    turns,
    note,
    items,
    facultyComment: "",
    reviewedBy: "",
    reviewedAt: "",
  };

  const all = loadEncounters();
  saveEncounters([record, ...all]);
  return record;
}

export function updateEncounterReview(
  id: string,
  update: {
    status: "released" | "rejected";
    items: EvidenceItem[];
    facultyComment: string;
    reviewedBy: string;
  },
): EncounterRecord | undefined {
  const nowStr = new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  let saved: EncounterRecord | undefined;
  const next = loadEncounters().map((e) => {
    if (e.id !== id) return e;
    saved = {
      ...e,
      status: update.status,
      items: update.items,
      facultyComment: update.facultyComment,
      reviewedBy: update.reviewedBy,
      reviewedAt: `Today, ${nowStr}`,
    };
    return saved;
  });
  saveEncounters(next);
  return saved;
}

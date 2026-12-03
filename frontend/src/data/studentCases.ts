export const PATIENT_VOICES = [
  { id: "JBFqnCBsd6RMkjVDRZzb", label: "George — Mature Male (Warm)" },
  { id: "TX3LPaxmHKxFdv7VOQHJ", label: "Liam — Adult Male (Clear)" },
  { id: "EXAVITQu4vr4xnSDxMaL", label: "Sarah — Mature Female (Warm)" },
  { id: "Xb7hH8MSUJpSbSDYk0k2", label: "Alice — Adult Female (Direct)" },
] as const;

export type EncounterType = "diagnostic" | "difficult_news";

export interface DoorSheetCase {
  id: string;
  code: string;
  title: string;
  encounterType?: EncounterType;
  setting: string;
  specialty: string;
  durationMin: number;
  assignedBySchool: boolean;
  patient: {
    name: string;
    age: number;
    sex: string;
    demeanor: string;
    openingLine: string;
    voiceId?: string;
  };
  vitals: {
    bp: string;
    hr: string;
    rr: string;
    spo2: string;
    temp: string;
  };
  chart?: {
    intakeNote: string;
    medications: string[];
    allergies: string;
    preVisitResults: Array<{ label: string; value: string }>;
  };
  chiefComplaint: string;
  expectations: Array<{ domain: string; text: string }>;
  sampleReplies: Array<{ keywords: string[]; reply: string }>;
  spScript?: {
    background?: string;
    scriptStages?: string[];
    onRequest?: string[];
    neverVolunteer?: string[];
    emotionalCues?: string[];
    spInstructions?: string;
  };
}

export const CORE_CASES: DoorSheetCase[] = [
  {
    id: "chest-pain-58m",
    code: "MED-1001",
    title: "Chest discomfort",
    encounterType: "diagnostic",
    setting: "Outpatient Primary Care · Room 4",
    specialty: "Internal Medicine",
    durationMin: 8,
    assignedBySchool: true,
    patient: {
      name: "Robert Hale",
      age: 58,
      sex: "Male",
      demeanor: "Polite, minimizes symptoms, quietly worried",
      openingLine:
        "I’ve had this burning in my chest for two days. It’s probably just my heartburn again.",
    },
    vitals: {
      bp: "148/92",
      hr: "88 bpm",
      rr: "18 /min",
      spo2: "97% RA",
      temp: "98.4 °F",
    },
    chart: {
      intakeNote: "Walked into clinic unassisted; appears mildly uncomfortable at check-in.",
      medications: ["Lisinopril 10 mg PO daily", "Atorvastatin 20 mg PO nightly", "Omeprazole 20 mg PRN"],
      allergies: "NKDA",
      preVisitResults: [
        { label: "Prior Lipid Panel (6 mo ago)", value: "LDL 158 mg/dL · HDL 38 mg/dL · Total Chol 224 mg/dL" },
        { label: "Baseline Clinic Note", value: "History of hypertension, hyperlipidemia, and chronic GERD." },
      ],
    },
    chiefComplaint: "Two days of intermittent burning chest discomfort.",
    expectations: [
      { domain: "History", text: "Characterize onset, triggers, relieving factors, and associated symptoms." },
      { domain: "Communication", text: "Open with an unhurried prompt and respond to emotional cues." },
      { domain: "Reasoning", text: "Synthesize a concise problem representation and prioritized differential." },
    ],
    sampleReplies: [
      {
        keywords: ["start", "when", "bring", "trigger", "stairs", "worse", "better"],
        reply: "It comes on when I climb the stairs at home, then settles down after I sit and rest for a few minutes.",
      },
      {
        keywords: ["sweat", "breath", "nausea", "arm", "jaw", "radiat", "spread"],
        reply: "I do break out in a sweat and feel a little winded with it. Sometimes it aches into my left arm.",
      },
      {
        keywords: ["smoke", "family", "father", "dad", "history", "worr", "scare"],
        reply: "Pack a day for thirty years. My dad wasn’t much older than me when he had his heart attack.",
      },
    ],
  },
  {
    id: "difficult-news-64f",
    code: "MED-1002",
    title: "Delivering difficult news",
    encounterType: "difficult_news",
    setting: "Pulmonary Clinic · Consultation Room B",
    specialty: "Internal Medicine / Oncology",
    durationMin: 10,
    assignedBySchool: true,
    patient: {
      name: "Elena Morales",
      age: 64,
      sex: "Female",
      demeanor: "Warm, attentive, quietly bracing for results",
      openingLine:
        "Doctor, thank you for fitting me in. The nurse said my biopsy results are back—is everything okay?",
    },
    vitals: {
      bp: "132/80",
      hr: "82 bpm",
      rr: "16 /min",
      spo2: "98% RA",
      temp: "98.1 °F",
    },
    chart: {
      intakeNote: "Arrived alone for scheduled pathology follow-up; calm but visibly anxious.",
      medications: ["Levothyroxine 50 mcg PO daily", "Vitamin D3 1000 IU daily"],
      allergies: "Penicillin (rash)",
      preVisitResults: [
        { label: "CT Chest w/ Contrast (2 wk ago)", value: "2.8 cm spiculated right upper lobe pulmonary nodule; mild hilar prominence." },
        { label: "CT-Guided Biopsy Pathology (Final)", value: "Positive for primary non-small cell lung adenocarcinoma (TTF-1 positive). Molecular panel & staging PET-CT pending." },
      ],
    },
    chiefComplaint: "Follow-up visit to review CT-guided lung biopsy results.",
    expectations: [
      { domain: "Communication", text: "Assess patient understanding, deliver clear language, and pause for emotion." },
      { domain: "Empathy", text: "Acknowledge personal worries and explore support systems." },
      { domain: "Reasoning", text: "Outline immediate next steps and acknowledge clinical uncertainty clearly." },
    ],
    sampleReplies: [
      {
        keywords: ["expect", "understand", "told", "think", "hope"],
        reply: "I’ve been hoping the spot was just scar tissue from my pneumonia last winter. I came alone today because my daughter is at work.",
      },
      {
        keywords: ["cancer", "malignan", "tumor", "adenocarcinoma", "bad news", "serious"],
        reply: "Oh… I was trying to prepare myself, but hearing it out loud is hard. I keep thinking about my daughter’s wedding in October.",
      },
      {
        keywords: ["support", "family", "daughter", "worr", "help"],
        reply: "I just don’t want to become a burden on her right when she’s planning her wedding.",
      },
    ],
  },
  {
    id: "shortness-of-breath-42f",
    code: "MED-1003",
    title: "Acute shortness of breath",
    encounterType: "diagnostic",
    setting: "Urgent Care Evaluation Bay 2",
    specialty: "Emergency Medicine",
    durationMin: 8,
    assignedBySchool: true,
    patient: {
      name: "Maya Patel",
      age: 42,
      sex: "Female",
      demeanor: "Direct, slightly winded, trying to stay composed",
      openingLine:
        "I’ve been having trouble catching my breath since this morning, and it hurts on my right side when I take a deep breath.",
    },
    vitals: {
      bp: "126/78",
      hr: "104 bpm",
      rr: "22 /min",
      spo2: "94% RA",
      temp: "98.8 °F",
    },
    chart: {
      intakeNote: "Mildly tachypneic at rest; prefers sitting upright on exam table.",
      medications: ["Ethinyl estradiol / norgestimate (combined OCP) daily"],
      allergies: "NKDA",
      preVisitResults: [
        { label: "Triage Pulse Oximetry", value: "SpO₂ 94% on room air (drops to 91% with brief ambulation)." },
        { label: "Prior EHR Problem List", value: "No documented history of asthma, COPD, or cardiac disease." },
      ],
    },
    chiefComplaint: "Acute onset dyspnea and right-sided pleuritic chest pain since this morning.",
    expectations: [
      { domain: "History", text: "Screen for risk factors, recent travel, limb symptoms, and medications." },
      { domain: "Communication", text: "Pace questions calmly while acknowledging breathing discomfort." },
      { domain: "Reasoning", text: "Prioritize high-risk cardiopulmonary causes and initial diagnostic workup." },
    ],
    sampleReplies: [
      {
        keywords: ["travel", "flight", "trip", "sit", "surgery", "leg", "calf", "swell"],
        reply: "I just got back two days ago from an eleven-hour flight from London. Actually, my right calf has felt a little swollen and tender since yesterday.",
      },
      {
        keywords: ["med", "pill", "birth", "contracep", "estrogen", "smoke"],
        reply: "I take combined oral contraceptive pills. No other regular medications, and I don’t smoke.",
      },
      {
        keywords: ["scare", "worr", "breath", "winded", "feel"],
        reply: "It scares me how fast I get winded just walking down the hall. I’m worried I might collapse at work.",
      },
    ],
  },
];

export const CUSTOMIZER_OPTIONS = {
  encounterTypes: [
    { id: "diagnostic" as EncounterType, label: "Diagnostic Workup (HPI + Note)" },
    { id: "difficult_news" as EncounterType, label: "Delivering Difficult News (SPIKES)" },
  ],
  specialties: [
    "Internal Medicine",
    "Emergency Medicine",
    "Family Medicine",
    "Cardiology",
    "Pulmonology",
    "Oncology",
    "Surgery",
  ],
  settings: [
    "Outpatient Primary Care",
    "Emergency Evaluation Bay",
    "Inpatient Ward",
    "Specialty Consultation Clinic",
    "Telehealth Video Visit",
  ],
  complaints: [
    { id: "chest-pain-58m", label: "Exertional chest discomfort", type: "diagnostic" as EncounterType },
    { id: "difficult-news-64f", label: "Delivering lung biopsy results", type: "difficult_news" as EncounterType },
    { id: "shortness-of-breath-42f", label: "Acute pleuritic shortness of breath", type: "diagnostic" as EncounterType },
  ],
  demeanors: [
    "Quietly worried & minimizing",
    "Guarded & brief",
    "Anxious & talkative",
    "Composed & direct",
    "Frustrated by prior wait times",
    "Stoic, downplays pain",
  ],
  complexity: [
    "Foundational (MS1–MS2)",
    "Intermediate Clerkship (MS3)",
    "Advanced / High-Stakes (MS4–Intern)",
  ],
  rubricFocus: [
    "Full OSCE (History + Empathy + Note)",
    "SPIKES & NURSE Difficult News",
    "Focused History Taking",
    "NURSE Empathy & Emotional Cues",
    "Differential & Workup Reasoning",
  ],
};

const FALLBACK_REPLIES = [
  "I'm not really sure about that—mostly I'm just worried about what's going on.",
  "Honestly, I haven't paid close attention to that part.",
  "Could you ask that a different way? I want to make sure I'm answering what you need.",
  "Nothing really stands out there, just what's been bothering me today.",
];

let fallbackIdx = 0;

export function generatePatientReply(caseData: DoorSheetCase, studentText: string): string {
  const lower = studentText.toLowerCase().trim();
  if (/\b(hello|hi|hey|good morning|good afternoon|good evening|how are you|nice to meet)\b/.test(lower)) {
    return `Hi, thanks for seeing me. I'm ${caseData.patient.name}.`;
  }
  for (const candidate of caseData.sampleReplies) {
    if (candidate.keywords.some((kw) => lower.includes(kw))) {
      return candidate.reply;
    }
  }
  const reply = FALLBACK_REPLIES[fallbackIdx % FALLBACK_REPLIES.length];
  fallbackIdx += 1;
  return reply;
}

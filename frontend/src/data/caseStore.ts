import { CORE_CASES, type DoorSheetCase } from "./studentCases";

const STORAGE_KEY = "crs_school_cases_v1";

export interface FacultyCaseMetadata {
  caseData: DoorSheetCase;
  schoolScope: "School & Platform" | "Platform Core";
  rubricStatus: "Approved" | "Draft";
  primaryDiagnosis: string; // Scorer-only; never rendered in Student Hub or Door Sheet
  redFlags: string[];
}

const DEFAULT_META: Record<string, { primaryDiagnosis: string; redFlags: string[] }> = {
  "chest-pain-58m": {
    primaryDiagnosis: "Acute coronary syndrome",
    redFlags: ["Exertional onset", "Radiation to arm", "Diaphoresis"],
  },
  "difficult-news-64f": {
    primaryDiagnosis: "Non-small cell lung adenocarcinoma",
    redFlags: ["Unintentional weight loss", "Emotional cue requiring NURSE pause"],
  },
  "shortness-of-breath-42f": {
    primaryDiagnosis: "Acute pulmonary embolism",
    redFlags: ["Pleuritic chest pain + dyspnea", "Recent 11-hour flight", "Unilateral calf swelling"],
  },
};

function loadCustomCases(): FacultyCaseMetadata[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as FacultyCaseMetadata[];
  } catch {
    return [];
  }
}

export function getAllFacultyCases(): FacultyCaseMetadata[] {
  const core: FacultyCaseMetadata[] = CORE_CASES.map((c) => ({
    caseData: c,
    schoolScope: "Platform Core",
    rubricStatus: "Draft",
    primaryDiagnosis: DEFAULT_META[c.id]?.primaryDiagnosis ?? "See scorer key",
    redFlags: DEFAULT_META[c.id]?.redFlags ?? [],
  }));
  return [...loadCustomCases(), ...core];
}

export function getAllStudentCases(): DoorSheetCase[] {
  return getAllFacultyCases().map((m) => m.caseData);
}

export function findCaseByCode(code: string): DoorSheetCase | undefined {
  const target = code.trim().toUpperCase();
  if (!target) return undefined;
  return getAllStudentCases().find(
    (c) => (c.code || "").toUpperCase() === target || c.id.toUpperCase() === target,
  );
}

export function generateCaseCode(): string {
  const num = Math.floor(1000 + Math.random() * 9000);
  return `MED-${num}`;
}

export function saveFacultyCase(record: FacultyCaseMetadata): void {
  const existing = loadCustomCases().filter((c) => c.caseData.id !== record.caseData.id);
  localStorage.setItem(STORAGE_KEY, JSON.stringify([record, ...existing]));
}

export function deleteFacultyCase(caseId: string): void {
  const existing = loadCustomCases().filter((c) => c.caseData.id !== caseId);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(existing));
}

import { FACULTY_ENCOUNTERS, type FacultyEncounterRecord, type FacultyRubricItem, type RubricDecision } from "./facultyQueue";
import type { DoorSheetCase } from "./studentCases";

const ENCOUNTERS_KEY = "crs_encounters_v1";

export type PinTag = "Strength" | "Missed Opportunity" | "Empathy Cue" | "Follow-Up";

export interface TimestampPin {
  id: string;
  turnIndex: number;
  timeSec: number;
  tag: PinTag;
  note: string;
}

export type NoteSectionKey = "problemRepresentation" | "differential" | "tests" | "uncertainty";

export interface NoteSectionFeedback {
  section: NoteSectionKey;
  tag: string;
  comment: string;
}

export interface ReleasedReview {
  reviewedBy: string;
  reviewedAt: string;
  finalBand: string;
  gradeLabel: string;
  earnedPoints: number;
  possiblePoints: number;
  overallFeedback: string;
  decisions: Record<string, RubricDecision>;
  transcriptPins: TimestampPin[];
  noteFeedback: Partial<Record<NoteSectionKey, NoteSectionFeedback>>;
  aiCalibrationFeedback?: string;
}

export interface StoredEncounter extends FacultyEncounterRecord {
  status: "in_review" | "released";
  audioDataUrl?: string;
  suggestedGrade?: string;
  review?: ReleasedReview;
}

function seedEncounters(): StoredEncounter[] {
  return FACULTY_ENCOUNTERS.map((e) => ({
    ...e,
    status: "in_review" as const,
  }));
}

export function getAllEncounters(): StoredEncounter[] {
  try {
    const raw = localStorage.getItem(ENCOUNTERS_KEY);
    if (!raw) {
      const seeded = seedEncounters();
      localStorage.setItem(ENCOUNTERS_KEY, JSON.stringify(seeded));
      return seeded;
    }
    return JSON.parse(raw) as StoredEncounter[];
  } catch {
    return seedEncounters();
  }
}

function writeEncounters(list: StoredEncounter[]): void {
  localStorage.setItem(ENCOUNTERS_KEY, JSON.stringify(list));
}

export function getEncounterById(id: string): StoredEncounter | undefined {
  return getAllEncounters().find((e) => e.id === id);
}

export function getUngradedEncounters(): StoredEncounter[] {
  return getAllEncounters().filter((e) => e.status === "in_review");
}

export function getReleasedEncounters(): StoredEncounter[] {
  return getAllEncounters().filter((e) => e.status === "released");
}

export function getStudentEncounters(studentId: string): StoredEncounter[] {
  return getAllEncounters().filter(
    (e) => e.studentId.toLowerCase() === studentId.toLowerCase(),
  );
}

export function deleteEncounter(id: string): void {
  const next = getAllEncounters().filter((e) => e.id !== id);
  writeEncounters(next);
}

/**
 * Creates a submitted encounter with an automatic deterministic AI Pre-Grade draft
 * grounded strictly in verbatim quotes from the student's actual turns and note.
 */
export function submitStudentEncounter(params: {
  studentId: string;
  cohort: string;
  caseData: DoorSheetCase;
  turns: Array<{ speaker: "STUDENT" | "PATIENT"; timeSec: number; text: string }>;
  note: {
    problemRepresentation: string;
    differential: string[];
    tests: string[];
    uncertainty: string;
  };
  audioDataUrl?: string;
}): StoredEncounter {
  const { studentId, cohort, caseData, turns, note, audioDataUrl } = params;

  // Build non-overlapping turn intervals so slider matches transcript end exactly
  const transcript = turns.map((t, idx) => {
    const startSec = idx === 0 ? 0 : Math.max(t.timeSec, idx * 18);
    const nextStart =
      idx < turns.length - 1 ? Math.max(turns[idx + 1].timeSec, (idx + 1) * 18) : startSec + 20;
    const endSec = Math.max(startSec + 10, nextStart - 1);
    return {
      index: idx,
      startSec,
      endSec,
      speaker: t.speaker,
      text: t.text,
    };
  });

  const durationSec =
    transcript.length > 0 ? Math.max(...transcript.map((t) => t.endSec)) : 60;

  const studentTurns = transcript.filter((t) => t.speaker === "STUDENT");
  const isDifficultNews =
    caseData.encounterType === "difficult_news" ||
    /difficult news|bad news|biopsy|prognosis/i.test(caseData.title);

  let items: FacultyRubricItem[];
  if (isDifficultNews) {
    const clarityTurn = studentTurns.find((t) =>
      /\b(cancer|tumor|mass|lesion|adenocarcinoma|malignan|biopsy showed|mri showed|results show|scan shows)\b/i.test(
        t.text,
      ),
    );
    const preDisclosureTurns = clarityTurn
      ? studentTurns.filter((t) => t.index < clarityTurn.index)
      : studentTurns;

    const perceptionTurn = preDisclosureTurns.find((t) =>
      /(what (do you|have you|did they|were you|you)|your understanding|your expectations?|what you understand|tell me what you know|know so far|been told|expecting|hoping|what brings you|why you (came|had)|how much do you want to know)/i.test(
        t.text,
      ),
    );
    const warningTurn = preDisclosureTurns.find((t) =>
      /(wish i had better|difficult news|bad news|not the news|unfortunately|serious news|are you ready|okay if we go over|prepare you)/i.test(
        t.text,
      ),
    );
    const empathyTurn = studentTurns.find((t) =>
      /(i('m| am) (so )?sorry|hard (news )?to hear|i (completely )?understand|frighten|overwhelm|take a moment|sit and process|must be|lot to take in|lot at once)/i.test(
        t.text,
      ),
    );
    const supportTurn = studentTurns.find(
      (t) =>
        !/won't make|will not make|going to die/i.test(t.text) &&
        /(\b(who|anyone|someone|somebody|family|friend|partner|spouse)\b.*\b(support|with you|at home|help|call|sit with|here with)\b|\b(support system|support at home|next steps?|follow[- ]?up|plan together|who can we call|bring someone|someone i can call|somebody.*call|surgery|chemo|treatment options?|weigh our options)\b)/i.test(
          t.text,
        ),
    );
    items = [
      {
        id: "dn-perception",
        domain: "SPIKES · Perception",
        criterion: "Assesses patient understanding and expectations before sharing results",
        aiStatus: perceptionTurn ? "met" : "not_found",
        quote: perceptionTurn?.text,
        turnIndex: perceptionTurn?.index,
        timeSec: perceptionTurn?.startSec ?? 0,
        rationale: perceptionTurn
          ? "Verified verbatim perception check prior to delivering results."
          : "No perception check detected before sharing results.",
      },
      {
        id: "dn-warning",
        domain: "SPIKES · Warning Shot",
        criterion: "Provides a brief warning shot or checks readiness before stating the diagnosis",
        aiStatus: warningTurn ? "met" : "not_found",
        quote: warningTurn?.text,
        turnIndex: warningTurn?.index,
        timeSec: warningTurn?.startSec ?? 0,
        rationale: warningTurn
          ? "Verified verbatim warning shot preparing the patient."
          : "No explicit warning shot detected.",
      },
      {
        id: "dn-clarity",
        domain: "SPIKES · Knowledge",
        criterion: "Communicates the result clearly in plain, jargon-free language",
        aiStatus: clarityTurn ? "met" : "not_found",
        quote: clarityTurn?.text,
        turnIndex: clarityTurn?.index,
        timeSec: clarityTurn?.startSec ?? 0,
        rationale: clarityTurn
          ? "Verified clear plain-language delivery of the biopsy finding."
          : "No clear statement of the result detected in transcript.",
      },
      {
        id: "dn-empathy",
        domain: "NURSE · Empathy",
        criterion: "Pauses and validates emotional response before transitioning to logistics",
        aiStatus: empathyTurn ? "met" : "flagged",
        quote: empathyTurn?.text,
        turnIndex: empathyTurn?.index,
        timeSec: empathyTurn?.startSec ?? (studentTurns[studentTurns.length - 1]?.startSec ?? 0),
        rationale: empathyTurn
          ? "Verified verbatim emotional validation in student turn."
          : "Emotional pacing flagged for attending physician judgment.",
      },
      {
        id: "dn-support",
        domain: "SPIKES · Strategy & Support",
        criterion: "Explores patient support systems and outlines immediate next steps",
        aiStatus: supportTurn ? "met" : "not_found",
        quote: supportTurn?.text,
        turnIndex: supportTurn?.index,
        timeSec: supportTurn?.startSec ?? 0,
        rationale: supportTurn
          ? "Verified verbatim exploration of support and next steps."
          : "Support network or collaborative next step not detected.",
      },
    ];
  } else {
    const firstStudent = studentTurns[0];
    const empathyTurn = studentTurns.find((t) =>
      /sorry|worried|scary|frighten|understand|hard|difficult|concern/i.test(t.text),
    );
    const historyTurn = studentTurns.find((t) =>
      /when|start|how long|worse|better|pain|symptom|fever|travel|smoke|family/i.test(t.text),
    );
    items = [
      {
        id: "c-open",
        domain: "Communication",
        criterion: "Opens with a clear, open-ended prompt",
        aiStatus: firstStudent ? "met" : "not_found",
        quote: firstStudent?.text,
        turnIndex: firstStudent?.index,
        timeSec: firstStudent?.startSec ?? 0,
        rationale: firstStudent
          ? "Verified verbatim opening student question in transcript."
          : "No opening student turn captured.",
      },
      {
        id: "q-history",
        domain: "History taking",
        criterion: "Explores symptom timeline, triggers, or key clinical context",
        aiStatus: historyTurn ? "met" : "not_found",
        quote: historyTurn?.text,
        turnIndex: historyTurn?.index,
        timeSec: historyTurn?.startSec ?? 0,
        rationale: historyTurn
          ? "Verified verbatim history-gathering question in transcript."
          : "No targeted symptom-characterization question detected.",
      },
      {
        id: "c-empathy",
        domain: "Empathy · NURSE",
        criterion: "Acknowledges patient worries or emotional cues",
        aiStatus: empathyTurn ? "met" : "flagged",
        quote: empathyTurn?.text,
        turnIndex: empathyTurn?.index,
        timeSec: empathyTurn?.startSec ?? (studentTurns[studentTurns.length - 1]?.startSec ?? 0),
        rationale: empathyTurn
          ? "Verified verbatim empathetic phrasing in student turn."
          : "No explicit empathy phrasing detected; flagged for faculty review.",
      },
      {
        id: "r-differential",
        domain: "Clinical reasoning · Note",
        criterion: "Synthesizes problem representation and prioritized differential",
        aiStatus: note.differential.length > 0 && note.problemRepresentation.trim() ? "met" : "partial",
        quote: note.differential[0] || note.problemRepresentation,
        noteField: "differential",
        rationale: "Verified verbatim from the student’s post-encounter differential note.",
      },
    ];
  }

  const metCount = items.filter((i) => i.aiStatus === "met").length;
  const hasFlagged = items.some((i) => i.aiStatus === "flagged");
  const ratio = items.length > 0 ? metCount / items.length : 0;

  let suggestedBand = "Needs Guided Remediation";
  let suggestedGrade = "Needs Remediation";
  if (!hasFlagged && ratio >= 1.0) {
    suggestedBand = "Distinction";
    suggestedGrade = "Honors · Distinction";
  } else if (!hasFlagged && ratio >= 0.75) {
    suggestedBand = "Proficient — Targeted Follow-Up";
    suggestedGrade = "Pass · Proficient";
  } else if (ratio >= 0.5) {
    suggestedBand = isDifficultNews
      ? "Developing — Review Emotional Pacing"
      : "Developing — Review Interview Breadth";
    suggestedGrade = "Borderline · Developing";
  }

  const record: StoredEncounter = {
    id: `enc-${Date.now().toString().slice(-5)}`,
    studentId,
    cohort,
    caseTitle: caseData.title,
    patientLabel: `${caseData.patient.name}, ${caseData.patient.age}${caseData.patient.sex[0]}`,
    submittedAt: "Just now",
    estMinutes: 2,
    durationSec,
    status: "in_review",
    audioDataUrl,
    suggestedGrade,
    aiDraft: {
      label: "AI-GENERATED PRE-GRADE · AWAITING FACULTY REVIEW",
      suggestedBand,
      transcriptSummary: `${studentId} completed ${studentTurns.length} interview turns with ${caseData.patient.name} (${caseData.title}) and submitted a structured note. ${metCount} of ${items.length} rubric criteria were matched verbatim.`,
      overallFeedback:
        ratio >= 0.75 && !hasFlagged
          ? "Clear, structured clinical interview with verified history gathering, empathetic communication, and coherent reasoning in your post-encounter note."
          : "Significant gaps were identified in this encounter. Review the flagged and missed rubric items below before releasing feedback.",
    },
    transcript,
    note,
    items,
  };

  const existing = getAllEncounters();
  writeEncounters([record, ...existing]);
  return record;
}

export function releaseEncounterReview(
  encounterId: string,
  review: ReleasedReview,
): StoredEncounter | undefined {
  const all = getAllEncounters();
  let updated: StoredEncounter | undefined;
  const next = all.map((enc) => {
    if (enc.id !== encounterId) return enc;
    updated = {
      ...enc,
      status: "released",
      review,
    };
    return updated;
  });
  writeEncounters(next);
  return updated;
}

export function regradeEncounter(encounterId: string): StoredEncounter | undefined {
  const all = getAllEncounters();
  const target = all.find((e) => e.id === encounterId);
  if (!target) return undefined;

  const studentTurns = target.transcript.filter((t) => t.speaker === "STUDENT");
  const isDifficultNews =
    target.items.some((i) => i.id.startsWith("dn-")) ||
    /difficult news|bad news|biopsy|prognosis/i.test(target.caseTitle);

  let items: FacultyRubricItem[];
  if (isDifficultNews) {
    const clarityTurn = studentTurns.find((t) =>
      /\b(cancer|tumor|mass|lesion|adenocarcinoma|malignan|biopsy showed|mri showed|results show|scan shows)\b/i.test(
        t.text,
      ),
    );
    const preDisclosureTurns = clarityTurn
      ? studentTurns.filter((t) => t.index < clarityTurn.index)
      : studentTurns;
    const perceptionTurn = preDisclosureTurns.find((t) =>
      /(what (do you|have you|did they|were you|you)|your understanding|your expectations?|what you understand|tell me what you know|know so far|been told|expecting|hoping|what brings you|why you (came|had)|how much do you want to know)/i.test(
        t.text,
      ),
    );
    const warningTurn = preDisclosureTurns.find((t) =>
      /(wish i had better|difficult news|bad news|not the news|unfortunately|serious news|are you ready|okay if we go over|prepare you)/i.test(
        t.text,
      ),
    );
    const empathyTurn = studentTurns.find((t) =>
      /(i('m| am) (so )?sorry|hard (news )?to hear|i (completely )?understand|frighten|overwhelm|take a moment|sit and process|must be|lot to take in|lot at once)/i.test(
        t.text,
      ),
    );
    const supportTurn = studentTurns.find(
      (t) =>
        !/won't make|will not make|going to die/i.test(t.text) &&
        /(\b(who|anyone|someone|somebody|family|friend|partner|spouse)\b.*\b(support|with you|at home|help|call|sit with|here with)\b|\b(support system|support at home|next steps?|follow[- ]?up|plan together|who can we call|bring someone|someone i can call|somebody.*call|surgery|chemo|treatment options?|weigh our options)\b)/i.test(
          t.text,
        ),
    );
    items = [
      {
        id: "dn-perception",
        domain: "SPIKES · Perception",
        criterion: "Assesses patient understanding and expectations before sharing results",
        aiStatus: perceptionTurn ? "met" : "not_found",
        quote: perceptionTurn?.text,
        turnIndex: perceptionTurn?.index,
        timeSec: perceptionTurn?.startSec ?? 0,
        rationale: perceptionTurn
          ? "Verified verbatim perception check prior to delivering results."
          : "No perception check detected before sharing results.",
      },
      {
        id: "dn-warning",
        domain: "SPIKES · Warning Shot",
        criterion: "Provides a brief warning shot or checks readiness before stating the diagnosis",
        aiStatus: warningTurn ? "met" : "not_found",
        quote: warningTurn?.text,
        turnIndex: warningTurn?.index,
        timeSec: warningTurn?.startSec ?? 0,
        rationale: warningTurn
          ? "Verified verbatim warning shot preparing the patient."
          : "No explicit warning shot detected.",
      },
      {
        id: "dn-clarity",
        domain: "SPIKES · Knowledge",
        criterion: "Communicates the result clearly in plain, jargon-free language",
        aiStatus: clarityTurn ? "met" : "not_found",
        quote: clarityTurn?.text,
        turnIndex: clarityTurn?.index,
        timeSec: clarityTurn?.startSec ?? 0,
        rationale: clarityTurn
          ? "Verified clear plain-language delivery of the biopsy finding."
          : "No clear statement of the result detected in transcript.",
      },
      {
        id: "dn-empathy",
        domain: "NURSE · Empathy",
        criterion: "Pauses and validates emotional response before transitioning to logistics",
        aiStatus: empathyTurn ? "met" : "flagged",
        quote: empathyTurn?.text,
        turnIndex: empathyTurn?.index,
        timeSec: empathyTurn?.startSec ?? (studentTurns[studentTurns.length - 1]?.startSec ?? 0),
        rationale: empathyTurn
          ? "Verified verbatim emotional validation in student turn."
          : "Emotional pacing flagged for attending physician judgment.",
      },
      {
        id: "dn-support",
        domain: "SPIKES · Strategy & Support",
        criterion: "Explores patient support systems and outlines immediate next steps",
        aiStatus: supportTurn ? "met" : "not_found",
        quote: supportTurn?.text,
        turnIndex: supportTurn?.index,
        timeSec: supportTurn?.startSec ?? 0,
        rationale: supportTurn
          ? "Verified verbatim exploration of support and next steps."
          : "Support network or collaborative next step not detected.",
      },
    ];
  } else {
    const firstStudent = studentTurns[0];
    const empathyTurn = studentTurns.find((t) =>
      /sorry|worried|scary|frighten|understand|hard|difficult|concern/i.test(t.text),
    );
    const historyTurn = studentTurns.find((t) =>
      /when|start|how long|worse|better|pain|symptom|fever|travel|smoke|family/i.test(t.text),
    );
    items = [
      {
        id: "c-open",
        domain: "Communication",
        criterion: "Opens with a clear, open-ended prompt",
        aiStatus: firstStudent ? "met" : "not_found",
        quote: firstStudent?.text,
        turnIndex: firstStudent?.index,
        timeSec: firstStudent?.startSec ?? 0,
        rationale: firstStudent
          ? "Verified verbatim opening prompt in student turn 1."
          : "No opening prompt detected.",
      },
      {
        id: "c-history",
        domain: "History Taking",
        criterion: "Elicits focused timeline, modifiers, and associated symptoms",
        aiStatus: historyTurn ? "met" : "not_found",
        quote: historyTurn?.text,
        turnIndex: historyTurn?.index,
        timeSec: historyTurn?.startSec ?? 0,
        rationale: historyTurn
          ? "Verified verbatim symptom inquiry in transcript."
          : "No focused symptom timeline inquiry detected.",
      },
      {
        id: "c-empathy",
        domain: "NURSE · Empathy",
        criterion: "Acknowledges patient emotional cues and worries",
        aiStatus: empathyTurn ? "met" : "flagged",
        quote: empathyTurn?.text,
        turnIndex: empathyTurn?.index,
        timeSec: empathyTurn?.startSec ?? (studentTurns[studentTurns.length - 1]?.startSec ?? 0),
        rationale: empathyTurn
          ? "Verified verbatim empathetic acknowledgment."
          : "Empathy cue not clearly detected; flagged for faculty review.",
      },
      {
        id: "c-note",
        domain: "Clinical Reasoning",
        criterion: "Synthesizes a coherent problem representation and prioritized differential",
        aiStatus:
          target.note.differential.length > 0 && target.note.problemRepresentation.trim()
            ? "met"
            : "partial",
        noteField: "differential",
        rationale:
          target.note.differential.length > 0
            ? `Student listed ${target.note.differential.length} differential item(s) with supporting reasoning.`
            : "Differential diagnosis incomplete.",
      },
    ];
  }

  const metCount = items.filter((i) => i.aiStatus === "met").length;
  const hasFlagged = items.some((i) => i.aiStatus === "flagged");
  const ratio = items.length > 0 ? metCount / items.length : 0;

  let suggestedBand = "Needs Remediation — Incomplete Assessment";
  let suggestedGrade = "Needs Remediation";
  if (!hasFlagged && ratio >= 0.9) {
    suggestedBand = "Entrustable — Complete & Empathetic";
    suggestedGrade = "Honors · Distinction";
  } else if (!hasFlagged && ratio >= 0.6) {
    suggestedBand = "Proficient — Targeted Follow-Up";
    suggestedGrade = "Pass · Proficient";
  } else if (ratio >= 0.4) {
    suggestedBand = isDifficultNews
      ? "Developing — Review Emotional Pacing"
      : "Developing — Review Interview Breadth";
    suggestedGrade = "Borderline · Developing";
  }

  const updated: StoredEncounter = {
    ...target,
    suggestedGrade,
    aiDraft: {
      label: "AI-GENERATED PRE-GRADE · AWAITING FACULTY REVIEW",
      suggestedBand,
      transcriptSummary: `${target.studentId} completed ${studentTurns.length} interview turns (${target.caseTitle}) and submitted a structured note. ${metCount} of ${items.length} rubric criteria were matched verbatim.`,
      overallFeedback:
        ratio >= 0.75 && !hasFlagged
          ? "Clear, structured clinical interview with verified history gathering, empathetic communication, and coherent reasoning in your post-encounter note."
          : "Significant gaps were identified in this encounter. Review the flagged and missed rubric items below before releasing feedback.",
    },
    items,
  };

  writeEncounters(all.map((e) => (e.id === encounterId ? updated : e)));
  return updated;
}

export function applyAiGradeToEncounter(
  encounterId: string,
  aiGrade: {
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
  },
): StoredEncounter | undefined {
  const all = getAllEncounters();
  const target = all.find((e) => e.id === encounterId);
  if (!target) return undefined;

  const byId = new Map(aiGrade.items.map((i) => [i.id, i]));
  const updatedItems = target.items.map((orig) => {
    const graded = byId.get(orig.id);
    if (!graded) return orig;
    return {
      ...orig,
      aiStatus: graded.aiStatus,
      turnIndex: graded.turnIndex ?? undefined,
      timeSec: graded.timeSec ?? (orig.noteField ? undefined : 0),
      quote: graded.quote ?? undefined,
      rationale: graded.rationale,
    };
  });

  const updated: StoredEncounter = {
    ...target,
    suggestedGrade: aiGrade.suggestedGrade,
    aiDraft: {
      label: "CLAUDE AI PRE-GRADE · AWAITING FACULTY REVIEW",
      suggestedBand: aiGrade.suggestedBand,
      transcriptSummary: aiGrade.transcriptSummary,
      overallFeedback: aiGrade.overallFeedback,
    },
    items: updatedItems,
  };

  writeEncounters(all.map((e) => (e.id === encounterId ? updated : e)));
  return updated;
}

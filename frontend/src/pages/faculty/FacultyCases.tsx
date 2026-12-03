import { useState } from "react";
import { Link } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { MedsideLogo } from "@/components/ui/MedsideLogo";
import {
  deleteFacultyCase,
  generateCaseCode,
  getAllFacultyCases,
  saveFacultyCase,
  type FacultyCaseMetadata,
} from "@/data/caseStore";
import { PATIENT_VOICES, type EncounterType } from "@/data/studentCases";
import { api } from "@/lib/api";

export function FacultyCases() {
  const [cases, setCases] = useState<FacultyCaseMetadata[]>(() => getAllFacultyCases());
  const [showCreate, setShowCreate] = useState(false);

  // Script upload / AI auto-fill state
  const [rawScript, setRawScript] = useState("");
  const [parsingScript, setParsingScript] = useState(false);
  const [parseNotice, setParseNotice] = useState("");

  // Authoring form state
  const [title, setTitle] = useState("");
  const [encounterType, setEncounterType] = useState<EncounterType>("diagnostic");
  const [specialty, setSpecialty] = useState("Internal Medicine");
  const [setting, setSetting] = useState("Outpatient Clinic · Room 2");
  const [durationMin, setDurationMin] = useState(8);
  const [patientName, setPatientName] = useState("");
  const [patientAge, setPatientAge] = useState(52);
  const [patientSex, setPatientSex] = useState("Female");
  const [voiceId, setVoiceId] = useState<string>(PATIENT_VOICES[2].id);
  const [chiefComplaint, setChiefComplaint] = useState("");
  const [openingLine, setOpeningLine] = useState("");
  const [intakeNote, setIntakeNote] = useState("");
  const [medicationsText, setMedicationsText] = useState("");
  const [allergiesText, setAllergiesText] = useState("NKDA");
  const [preVisitResult, setPreVisitResult] = useState("");
  const [demeanor, setDemeanor] = useState("");
  const [patientBackground, setPatientBackground] = useState("");
  const [scriptStagesText, setScriptStagesText] = useState("");
  const [historyOnRequestText, setHistoryOnRequestText] = useState("");
  const [privateWorriesText, setPrivateWorriesText] = useState("");
  const [spInstructions, setSpInstructions] = useState("");
  const [primaryDiagnosis, setPrimaryDiagnosis] = useState("");
  const [redFlagsText, setRedFlagsText] = useState("");
  const [formError, setFormError] = useState("");
  const [justPublished, setJustPublished] = useState("");

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setRawScript(text);
    setParseNotice(`Loaded "${file.name}". Click Auto-Fill Fields to populate the form.`);
  };

  const handleAutoFillFromScript = async () => {
    if (!rawScript.trim()) return;
    setParsingScript(true);
    setParseNotice("");
    try {
      const parsed = await api.parseCaseScript(rawScript);
      if (parsed.title) setTitle(parsed.title);
      if (parsed.encounter_type === "difficult_news" || parsed.encounter_type === "diagnostic") {
        setEncounterType(parsed.encounter_type);
      }
      if (parsed.specialty) setSpecialty(parsed.specialty);
      if (parsed.setting) setSetting(parsed.setting);
      if (parsed.duration_min) setDurationMin(parsed.duration_min);
      if (parsed.patient_name) setPatientName(parsed.patient_name);
      if (parsed.patient_age) setPatientAge(parsed.patient_age);
      if (parsed.patient_sex === "Male" || parsed.patient_sex === "Female") {
        setPatientSex(parsed.patient_sex);
        setVoiceId(
          parsed.patient_sex === "Male" ? PATIENT_VOICES[0].id : PATIENT_VOICES[2].id,
        );
      }
      if (parsed.demeanor) setDemeanor(parsed.demeanor);
      if (parsed.chief_complaint) setChiefComplaint(parsed.chief_complaint);
      if (parsed.opening_line) setOpeningLine(parsed.opening_line);
      if (parsed.intake_note) setIntakeNote(parsed.intake_note);
      if (parsed.medications) setMedicationsText(parsed.medications);
      if (parsed.allergies) setAllergiesText(parsed.allergies);
      if (parsed.pre_visit_result) setPreVisitResult(parsed.pre_visit_result);
      if (parsed.patient_background) setPatientBackground(parsed.patient_background);
      if (parsed.script_stages?.length) setScriptStagesText(parsed.script_stages.join("\n"));
      if (parsed.history_on_request?.length) {
        setHistoryOnRequestText(parsed.history_on_request.join("\n"));
      }
      const combinedCues = [
        ...(parsed.private_worries ?? []),
        ...(parsed.emotional_cues ?? []),
      ].filter(Boolean);
      if (combinedCues.length) setPrivateWorriesText(combinedCues.join("\n"));
      if (parsed.sp_instructions) setSpInstructions(parsed.sp_instructions);
      if (parsed.primary_diagnosis) setPrimaryDiagnosis(parsed.primary_diagnosis);
      if (parsed.red_flags) setRedFlagsText(parsed.red_flags);
      setParseNotice("Fields populated from script. Review and adjust before publishing.");
    } catch {
      const firstLine = rawScript.trim().split("\n")[0].slice(0, 72);
      setTitle(firstLine || "Uploaded Clinical Case");
      setChiefComplaint(rawScript.trim().slice(0, 160));
      setParseNotice("Populated locally from script text. Review and refine fields below.");
    } finally {
      setParsingScript(false);
    }
  };

  const handlePublish = (e: React.FormEvent) => {
    e.preventDefault();
    const needsDiagnosis = encounterType !== "difficult_news";
    if (
      !title.trim() ||
      !patientName.trim() ||
      !chiefComplaint.trim() ||
      (needsDiagnosis && !primaryDiagnosis.trim())
    ) {
      setFormError(
        needsDiagnosis
          ? "Fill in Case Title, Patient Name, Chief Complaint, and Primary Diagnosis."
          : "Fill in Case Title, Patient Name, and Chief Complaint.",
      );
      return;
    }

    const slug = `${title
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "")}-${patientAge}${patientSex[0].toLowerCase()}`;
    const caseCode = generateCaseCode();
    const resolvedDiagnosis =
      primaryDiagnosis.trim() || "Delivering difficult news (SPIKES / NURSE)";
    const parsedStages = scriptStagesText
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);
    const parsedOnRequest = historyOnRequestText
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);
    const parsedWorries = privateWorriesText
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);
    const resolvedDemeanor =
      demeanor.trim() ||
      (encounterType === "difficult_news"
        ? "Mildly anxious, conversational, emotionally responsive"
        : "Composed, attentive");

    const newRecord: FacultyCaseMetadata = {
      schoolScope: "School & Platform",
      rubricStatus: "Draft",
      primaryDiagnosis: resolvedDiagnosis,
      redFlags: redFlagsText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      caseData: {
        id: slug,
        code: caseCode,
        title: title.trim(),
        encounterType,
        setting: setting.trim(),
        specialty: specialty.trim(),
        durationMin,
        assignedBySchool: true,
        patient: {
          name: patientName.trim(),
          age: patientAge,
          sex: patientSex,
          demeanor: resolvedDemeanor,
          voiceId,
          openingLine:
            openingLine.trim() ||
            `Hello doctor, I came in today because of ${chiefComplaint.trim().toLowerCase()}.`,
        },
        vitals: {
          bp: "128/80",
          hr: "84 bpm",
          rr: "16 /min",
          spo2: "98% RA",
          temp: "98.6 °F",
        },
        chart: {
          intakeNote:
            intakeNote.trim() || "Arrived on time for scheduled evaluation; appears mildly uncomfortable.",
          medications: medicationsText
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean).length
            ? medicationsText
                .split(",")
                .map((s) => s.trim())
                .filter(Boolean)
            : ["None documented"],
          allergies: allergiesText.trim() || "NKDA",
          preVisitResults: preVisitResult.trim()
            ? [{ label: "Pre-Visit Result / Record", value: preVisitResult.trim() }]
            : [{ label: "Prior EHR Record", value: "No acute labs or imaging on file yet." }],
        },
        chiefComplaint: chiefComplaint.trim(),
        expectations:
          encounterType === "difficult_news"
            ? [
                { domain: "SPIKES", text: "Check perception, give a warning shot, and deliver news plainly." },
                { domain: "NURSE", text: "Pause for emotion and validate fears before logistics." },
                { domain: "Next Steps", text: "Explore support systems and clarify immediate follow-up." },
              ]
            : [
                { domain: "History", text: "Elicit focused symptom timeline, triggers, and red flags." },
                { domain: "Communication", text: "Open with an unhurried prompt and respond to cues." },
                { domain: "Reasoning", text: "Provide a prioritized differential and initial workup." },
              ],
        sampleReplies: [
          {
            keywords: ["start", "when", "pain", "feel", "worse", "symptom"],
            reply:
              parsedOnRequest[0] ||
              "It started a couple of days ago and has been gradually getting harder to ignore.",
          },
          {
            keywords: ["worr", "scare", "concern", "family"],
            reply:
              parsedWorries[0] ||
              "I'm mostly worried this could be something serious that affects my family.",
          },
        ],
        spScript: {
          background: patientBackground.trim() || undefined,
          scriptStages: parsedStages,
          onRequest: parsedOnRequest,
          neverVolunteer: encounterType === "diagnostic" ? parsedWorries : [],
          emotionalCues: encounterType === "difficult_news" ? parsedWorries : [],
          spInstructions: spInstructions.trim() || undefined,
        },
      },
    };

    saveFacultyCase(newRecord);
    void api
      .createFacultyCase({
        id: slug,
        version: 1,
        title: title.trim(),
        status: "draft",
        patient: {
          name: patientName.trim(),
          age: patientAge,
          sex: patientSex.toLowerCase(),
          opening_line: newRecord.caseData.patient.openingLine,
          personality: newRecord.caseData.patient.demeanor,
          voice_id: voiceId,
        },
        history: {
          volunteered: [chiefComplaint.trim()],
          on_request:
            parsedOnRequest.length > 0
              ? parsedOnRequest
              : newRecord.caseData.sampleReplies.map((r) => r.reply),
          never_volunteer: encounterType === "diagnostic" ? parsedWorries : [],
          emotional_cues: encounterType === "difficult_news" ? parsedWorries : [],
          background: patientBackground.trim(),
          script_stages: parsedStages,
          sp_instructions: spInstructions.trim(),
        },
        key: {
          diagnosis: resolvedDiagnosis,
          expected_differential: [resolvedDiagnosis],
          red_flags: newRecord.redFlags,
        },
        rubric_ids:
          encounterType === "difficult_news"
            ? ["difficult_news", "reasoning"]
            : ["questioning", "reasoning", "communication"],
        chart: newRecord.caseData.chart,
      })
      .catch(() => {});
    setCases(getAllFacultyCases());
    setJustPublished(`${title.trim()} (${caseCode})`);
    setShowCreate(false);
    setFormError("");
    setTitle("");
    setPatientName("");
    setDemeanor("");
    setChiefComplaint("");
    setOpeningLine("");
    setPatientBackground("");
    setScriptStagesText("");
    setHistoryOnRequestText("");
    setPrivateWorriesText("");
    setSpInstructions("");
    setPrimaryDiagnosis("");
    setRedFlagsText("");
  };

  return (
    <div className="min-h-screen bg-paper text-ink">
      <header className="border-b border-rule bg-paper-elevated sticky top-0 z-20">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-3.5 sm:px-8">
          <div className="flex items-center gap-6">
            <MedsideLogo />
            <nav aria-label="Faculty sections" className="flex items-center gap-5 text-xs font-stamp uppercase tracking-wider">
              <Link to="/faculty/queue" className="text-ink-muted hover:text-ink">
                Review Queue
              </Link>
              <Link to="/faculty/cases" className="text-accent border-b border-accent pb-0.5">
                Case Library
              </Link>
            </nav>
          </div>

          <div className="flex items-center gap-3">
            <Link to="/faculty">
              <Button variant="secondary" size="sm">
                Sign Out
              </Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-5 py-10 sm:px-8 space-y-10">
        {/* Header */}
        <section className="reveal reveal-1 flex flex-wrap items-end justify-between gap-6 border-b border-rule pb-8">
          <div className="space-y-2 max-w-2xl">
            <p className="type-label text-accent">School &amp; Platform Database</p>
            <h1 className="type-display">Clinical case library.</h1>
            <p className="text-sm text-ink-muted leading-relaxed">
              Cases authored here publish directly to your school’s Student Hub and the platform
              case catalog while keeping scoring keys strictly isolated from students and voice
              agents.
            </p>
          </div>
          <Button variant="primary" onClick={() => setShowCreate((s) => !s)}>
            {showCreate ? "Close Authoring Form" : "+ Create New Case"}
          </Button>
        </section>

        {justPublished && (
          <div className="border border-accent/40 bg-accent-tint px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <span className="font-stamp text-xs text-accent">
              Published {justPublished} to the case database. Share this code with students if
              needed.
            </span>
          </div>
        )}

        {/* Create New Case Form */}
        {showCreate && (
          <form
            onSubmit={handlePublish}
            className="border border-ink bg-paper-elevated p-6 space-y-6 reveal reveal-1"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-rule pb-3">
              <h2 className="type-heading">Author new clinical station</h2>
              <span className="font-stamp text-[11px] text-ink-muted">
                AUTO-SYNCS TO ALL SCHOOL STUDENT SECTIONS
              </span>
            </div>

            {/* Script Upload & AI Auto-Fill */}
            <div className="border border-rule bg-paper p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="type-label text-accent">Import Case Script (AI Auto-Fill)</p>
                  <p className="text-xs text-ink-muted mt-0.5">
                    Upload a .txt/.md case script or paste notes below to populate Door Sheet,
                    Voice Agent, and isolated Scorer Key fields automatically.
                  </p>
                </div>
                <label className="cursor-pointer border border-rule-strong bg-paper-elevated px-3 py-1.5 font-stamp text-[11px] uppercase tracking-wider text-ink hover:border-ink transition-colors">
                  Upload Script (.txt / .md)
                  <input
                    type="file"
                    accept=".txt,.md,text/plain,text/markdown"
                    onChange={handleFileUpload}
                    className="sr-only"
                  />
                </label>
              </div>
              <textarea
                rows={3}
                value={rawScript}
                onChange={(e) => setRawScript(e.target.value)}
                placeholder="Paste a standardized patient script, clinical vignette, or OSCE blueprint here…"
                className="w-full border border-rule bg-paper-elevated px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
              />
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="font-stamp text-[11px] text-ink-muted">
                  {parseNotice || "AI extracts fields for your review before publishing."}
                </span>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={!rawScript.trim() || parsingScript}
                  onClick={() => void handleAutoFillFromScript()}
                >
                  {parsingScript ? "Extracting Fields…" : "Auto-Fill Fields from Script"}
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <label className="space-y-1 sm:col-span-2">
                <span className="font-stamp text-[11px] uppercase tracking-wider text-ink-muted">
                  Case Title
                </span>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Right lower quadrant abdominal pain"
                  className="w-full border border-rule-strong bg-paper px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
                />
              </label>

              <label className="space-y-1">
                <span className="font-stamp text-[11px] uppercase tracking-wider text-ink-muted">
                  Encounter Rubric Type
                </span>
                <select
                  value={encounterType}
                  onChange={(e) => setEncounterType(e.target.value as EncounterType)}
                  className="w-full border border-rule-strong bg-paper px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
                >
                  <option value="diagnostic">Diagnostic Workup (HPI + Note)</option>
                  <option value="difficult_news">Delivering Difficult News (SPIKES / NURSE)</option>
                </select>
              </label>

              <label className="space-y-1">
                <span className="font-stamp text-[11px] uppercase tracking-wider text-ink-muted">
                  Specialty
                </span>
                <input
                  type="text"
                  value={specialty}
                  onChange={(e) => setSpecialty(e.target.value)}
                  className="w-full border border-rule-strong bg-paper px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
                />
              </label>

              <label className="space-y-1">
                <span className="font-stamp text-[11px] uppercase tracking-wider text-ink-muted">
                  Window (Minutes)
                </span>
                <input
                  type="number"
                  min={4}
                  max={30}
                  value={durationMin}
                  onChange={(e) => setDurationMin(Number(e.target.value))}
                  className="w-full border border-rule-strong bg-paper px-3 py-2 text-sm font-stamp text-ink focus:border-accent focus:outline-none"
                />
              </label>

              <label className="space-y-1">
                <span className="font-stamp text-[11px] uppercase tracking-wider text-ink-muted">
                  Patient Name
                </span>
                <input
                  type="text"
                  value={patientName}
                  onChange={(e) => setPatientName(e.target.value)}
                  placeholder="e.g. David Chen"
                  className="w-full border border-rule-strong bg-paper px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
                />
              </label>

              <label className="space-y-1">
                <span className="font-stamp text-[11px] uppercase tracking-wider text-ink-muted">
                  Age
                </span>
                <input
                  type="number"
                  min={18}
                  max={99}
                  value={patientAge}
                  onChange={(e) => setPatientAge(Number(e.target.value))}
                  className="w-full border border-rule-strong bg-paper px-3 py-2 text-sm font-stamp text-ink focus:border-accent focus:outline-none"
                />
              </label>

              <label className="space-y-1">
                <span className="font-stamp text-[11px] uppercase tracking-wider text-ink-muted">
                  Sex
                </span>
                <select
                  value={patientSex}
                  onChange={(e) => setPatientSex(e.target.value)}
                  className="w-full border border-rule-strong bg-paper px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
                >
                  <option value="Female">Female</option>
                  <option value="Male">Male</option>
                </select>
              </label>

              <label className="space-y-1">
                <span className="font-stamp text-[11px] uppercase tracking-wider text-ink-muted">
                  Patient Voice (ElevenLabs)
                </span>
                <select
                  value={voiceId}
                  onChange={(e) => setVoiceId(e.target.value)}
                  className="w-full border border-rule-strong bg-paper px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
                >
                  {PATIENT_VOICES.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1">
                <span className="font-stamp text-[11px] uppercase tracking-wider text-ink-muted">
                  Clinical Setting
                </span>
                <input
                  type="text"
                  value={setting}
                  onChange={(e) => setSetting(e.target.value)}
                  className="w-full border border-rule-strong bg-paper px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <label className="space-y-1">
                <span className="font-stamp text-[11px] uppercase tracking-wider text-ink-muted">
                  Door Sheet Chief Complaint (Student-Visible)
                </span>
                <input
                  type="text"
                  value={chiefComplaint}
                  onChange={(e) => setChiefComplaint(e.target.value)}
                  placeholder="e.g. 24 hours of worsening abdominal pain and low-grade fever."
                  className="w-full border border-rule-strong bg-paper px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
                />
              </label>

              <label className="space-y-1">
                <span className="font-stamp text-[11px] uppercase tracking-wider text-ink-muted">
                  Patient Opening Line
                </span>
                <input
                  type="text"
                  value={openingLine}
                  onChange={(e) => setOpeningLine(e.target.value)}
                  placeholder="Optional custom opening line…"
                  className="w-full border border-rule-strong bg-paper px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-4">
              <label className="space-y-1">
                <span className="font-stamp text-[11px] uppercase tracking-wider text-ink-muted">
                  Nurse Intake Note (Optional)
                </span>
                <input
                  type="text"
                  value={intakeNote}
                  onChange={(e) => setIntakeNote(e.target.value)}
                  placeholder="e.g. Guarding RLQ at triage; afebrile earlier."
                  className="w-full border border-rule-strong bg-paper px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
                />
              </label>

              <label className="space-y-1">
                <span className="font-stamp text-[11px] uppercase tracking-wider text-ink-muted">
                  Active Medications (Comma-Separated)
                </span>
                <input
                  type="text"
                  value={medicationsText}
                  onChange={(e) => setMedicationsText(e.target.value)}
                  placeholder="e.g. Lisinopril 10 mg, Ibuprofen PRN"
                  className="w-full border border-rule-strong bg-paper px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
                />
              </label>

              <label className="space-y-1">
                <span className="font-stamp text-[11px] uppercase tracking-wider text-ink-muted">
                  Allergies
                </span>
                <input
                  type="text"
                  value={allergiesText}
                  onChange={(e) => setAllergiesText(e.target.value)}
                  placeholder="e.g. NKDA or Penicillin (rash)"
                  className="w-full border border-rule-strong bg-paper px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
                />
              </label>

              <label className="space-y-1">
                <span className="font-stamp text-[11px] uppercase tracking-wider text-ink-muted">
                  Pre-Visit Lab / Imaging Result (Optional)
                </span>
                <input
                  type="text"
                  value={preVisitResult}
                  onChange={(e) => setPreVisitResult(e.target.value)}
                  placeholder="e.g. WBC 13.4 · CT/biopsy summary"
                  className="w-full border border-rule-strong bg-paper px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
                />
              </label>
            </div>

            {/* Modular Standardized Patient Script (Fed Directly to Voice Agent) */}
            <div className="border-t border-rule pt-4 space-y-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="type-label text-accent">
                  Standardized Patient Script ·{" "}
                  {encounterType === "difficult_news"
                    ? "Empathy / Difficult News"
                    : "Diagnostic / History-Taking"}
                </p>
                <span className="font-stamp text-[10px] uppercase tracking-wider text-ink-muted">
                  SENT TO VOICE AGENT · HIDDEN FROM STUDENTS
                </span>
              </div>

              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <label className="space-y-1">
                  <span className="font-stamp text-[11px] uppercase tracking-wider text-ink-muted">
                    Baseline Demeanor / Tone
                  </span>
                  <input
                    type="text"
                    value={demeanor}
                    onChange={(e) => setDemeanor(e.target.value)}
                    placeholder={
                      encounterType === "difficult_news"
                        ? "e.g. Conversational, optimistic initially, mildly anxious"
                        : "e.g. Quietly worried, minimizes symptoms until asked"
                    }
                    className="w-full border border-rule-strong bg-paper px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
                  />
                </label>

                <label className="space-y-1">
                  <span className="font-stamp text-[11px] uppercase tracking-wider text-ink-muted">
                    SP Acting &amp; Pacing Instructions
                  </span>
                  <input
                    type="text"
                    value={spInstructions}
                    onChange={(e) => setSpInstructions(e.target.value)}
                    placeholder="e.g. Allow natural pauses. Adjust emotional intensity based on student empathy."
                    className="w-full border border-rule-strong bg-paper px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
                  />
                </label>
              </div>

              <label className="block space-y-1">
                <span className="font-stamp text-[11px] uppercase tracking-wider text-ink-muted">
                  Patient Background (Lived Context)
                </span>
                <textarea
                  rows={3}
                  value={patientBackground}
                  onChange={(e) => setPatientBackground(e.target.value)}
                  placeholder="Full patient backstory, prior visit context, family history, and what the patient expects coming into the room..."
                  className="w-full border border-rule-strong bg-paper px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
                />
              </label>

              {encounterType === "difficult_news" ? (
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                  <label className="space-y-1">
                    <span className="font-stamp text-[11px] uppercase tracking-wider text-ink-muted">
                      Emotional Progression &amp; Key Phrases (1 Stage per Line)
                    </span>
                    <textarea
                      rows={5}
                      value={scriptStagesText}
                      onChange={(e) => setScriptStagesText(e.target.value)}
                      placeholder={
                        "Opening (Mildly anxious): Chief complaint...\nUpon Receiving News (Shock): 'Wait... what?' | 'Am I going to die?'\nFamily Concerns (Tearful): 'What about my kids?'"
                      }
                      className="w-full border border-rule-strong bg-paper px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
                    />
                  </label>

                  <label className="space-y-1">
                    <span className="font-stamp text-[11px] uppercase tracking-wider text-ink-muted">
                      Emotional Cues &amp; Family Concerns (1 per Line)
                    </span>
                    <textarea
                      rows={5}
                      value={privateWorriesText}
                      onChange={(e) => setPrivateWorriesText(e.target.value)}
                      placeholder={
                        "My mother died from a brain tumor. Is the same thing going to happen to me?\nWhat about my kids?"
                      }
                      className="w-full border border-rule-strong bg-paper px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
                    />
                  </label>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                  <label className="space-y-1">
                    <span className="font-stamp text-[11px] uppercase tracking-wider text-ink-muted">
                      History Shared Only If Asked (1 Fact per Line)
                    </span>
                    <textarea
                      rows={4}
                      value={historyOnRequestText}
                      onChange={(e) => setHistoryOnRequestText(e.target.value)}
                      placeholder={
                        "Pain started 2 days ago around the umbilicus and moved to RLQ.\nNausea without vomiting; low-grade fever since last night."
                      }
                      className="w-full border border-rule-strong bg-paper px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
                    />
                  </label>

                  <label className="space-y-1">
                    <span className="font-stamp text-[11px] uppercase tracking-wider text-ink-muted">
                      Private Worries / Emotional Cues (1 per Line)
                    </span>
                    <textarea
                      rows={4}
                      value={privateWorriesText}
                      onChange={(e) => setPrivateWorriesText(e.target.value)}
                      placeholder="Worried about missing work or needing surgery."
                      className="w-full border border-rule-strong bg-paper px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
                    />
                  </label>
                </div>
              )}
            </div>

            <div className="border-t border-rule pt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
              <label className="space-y-1">
                <span className="font-stamp text-[11px] uppercase tracking-wider text-highlight">
                  Scorer-Only Primary Diagnosis{" "}
                  {encounterType === "difficult_news"
                    ? "(Optional for difficult news)"
                    : "(Hidden from Voice & Students)"}
                </span>
                <input
                  type="text"
                  value={primaryDiagnosis}
                  onChange={(e) => setPrimaryDiagnosis(e.target.value)}
                  placeholder={
                    encounterType === "difficult_news"
                      ? "Optional — e.g. Non-small cell lung adenocarcinoma"
                      : "e.g. Acute appendicitis"
                  }
                  className="w-full border border-rule-strong bg-paper px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
                />
              </label>

              <label className="space-y-1">
                <span className="font-stamp text-[11px] uppercase tracking-wider text-highlight">
                  Scorer-Only Red Flags{" "}
                  {encounterType === "difficult_news"
                    ? "(Optional)"
                    : "(Comma-Separated)"}
                </span>
                <input
                  type="text"
                  value={redFlagsText}
                  onChange={(e) => setRedFlagsText(e.target.value)}
                  placeholder="e.g. Periumbilical migration, Rebound tenderness, Fever"
                  className="w-full border border-rule-strong bg-paper px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
                />
              </label>
            </div>

            {formError && <p className="text-xs font-stamp text-highlight">{formError}</p>}

            <div className="flex items-center justify-end gap-3 pt-2">
              <Button type="button" variant="secondary" onClick={() => setShowCreate(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary">
                Publish to School &amp; Student Hub
              </Button>
            </div>
          </form>
        )}

        {/* Case Catalog Table */}
        <section className="reveal reveal-2 divide-y divide-rule border-t border-b border-rule bg-paper-elevated">
          {cases.map((item) => (
            <div
              key={item.caseData.id}
              className="grid grid-cols-1 gap-4 p-6 md:grid-cols-12 md:items-center"
            >
              <div className="md:col-span-5 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-serif text-xl text-ink">{item.caseData.title}</h2>
                  <Badge variant="accent">{item.caseData.specialty}</Badge>
                </div>
                <p className="text-xs font-stamp text-ink-muted">
                  {item.caseData.patient.name}, {item.caseData.patient.age}
                  {item.caseData.patient.sex[0]} · {item.caseData.setting} · {item.caseData.durationMin} MIN
                </p>
              </div>

              <div className="md:col-span-4 space-y-1">
                <p className="font-stamp text-[10px] uppercase tracking-wider text-ink-muted">
                  SCORER KEY (ISOLATED)
                </p>
                <p className="text-sm font-medium text-ink">{item.primaryDiagnosis}</p>
              </div>

              <div className="md:col-span-3 flex flex-wrap md:justify-end items-center gap-3">
                <span className="font-stamp text-xs text-ink font-medium">
                  Code: {item.caseData.code || item.caseData.id}
                </span>
                <Badge variant="draft">{item.schoolScope}</Badge>
                {item.schoolScope === "School & Platform" && (
                  <Button
                    variant="safety"
                    size="sm"
                    onClick={() => {
                      deleteFacultyCase(item.caseData.id);
                      setCases(getAllFacultyCases());
                    }}
                  >
                    Delete
                  </Button>
                )}
              </div>
            </div>
          ))}
        </section>
      </main>
    </div>
  );
}

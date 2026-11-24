import { useState } from "react";
import { BrowserRouter, Link, Route, Routes, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { MedsideLogo } from "@/components/ui/MedsideLogo";
import { api } from "@/lib/api";
import { StudentLogin } from "@/pages/student/StudentLogin";
import { StudentHub } from "@/pages/student/StudentHub";
import { StudentEncounterFlow } from "@/pages/student/StudentEncounterFlow";
import { StudentFeedback } from "@/pages/student/StudentFeedback";
import { FacultyQueue } from "@/pages/faculty/FacultyQueue";
import { FacultyVerifier } from "@/pages/faculty/FacultyVerifier";
import { FacultyCases } from "@/pages/faculty/FacultyCases";

function LandingPage() {
  return (
    <div className="min-h-screen bg-paper text-ink flex flex-col">
      {/* Masthead */}
      <header className="border-b border-rule bg-paper/95 backdrop-blur-[2px] sticky top-0 z-20">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-4 sm:px-10">
          <MedsideLogo />

          <nav aria-label="Portal sign in" className="flex items-center gap-5">
            <Link
              to="/student"
              className="link-rule text-sm text-ink-muted hover:text-ink"
            >
              Student Portal
            </Link>
            <Link to="/faculty">
              <Button variant="primary" size="sm">
                Faculty Sign In
              </Button>
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl flex-1 px-6 py-16 sm:px-10 sm:py-24 space-y-24">
        {/* Hero */}
        <section className="reveal reveal-1 grid grid-cols-1 gap-14 lg:grid-cols-12 items-start">
          <div className="lg:col-span-7 space-y-6">
            <h1 className="type-display">
              Clinical reasoning, practiced at the bedside.
            </h1>
            <p className="max-w-lg text-base leading-[1.7] text-ink-muted">
              Voice-based patient practice for medical students, reviewed and released by faculty.
            </p>
            <div className="flex flex-wrap items-center gap-4 pt-2">
              <Link to="/student">
                <Button variant="primary" size="lg">
                  Enter Student Portal
                </Button>
              </Link>
              <Link to="/faculty">
                <Button variant="secondary" size="lg">
                  Enter Faculty Portal
                </Button>
              </Link>
            </div>
          </div>

          <ol className="lg:col-span-5 border-t border-rule lg:border-t-0 lg:border-l lg:pl-10 divide-y divide-rule">
            <li className="py-4 first:pt-0 flex items-baseline gap-4">
              <span className="font-serif text-2xl text-accent w-8 shrink-0">01</span>
              <div>
                <p className="text-sm font-medium text-ink">Speak with a patient</p>
                <p className="text-sm text-ink-muted mt-0.5">
                  Practice real-time interviews and write a short clinical note.
                </p>
              </div>
            </li>
            <li className="py-4 flex items-baseline gap-4">
              <span className="font-serif text-2xl text-accent w-8 shrink-0">02</span>
              <div>
                <p className="text-sm font-medium text-ink">Every quote checked</p>
                <p className="text-sm text-ink-muted mt-0.5">
                  Feedback ties directly to the student’s own words.
                </p>
              </div>
            </li>
            <li className="py-4 last:pb-0 flex items-baseline gap-4">
              <span className="font-serif text-2xl text-accent w-8 shrink-0">03</span>
              <div>
                <p className="text-sm font-medium text-ink">Faculty decide</p>
                <p className="text-sm text-ink-muted mt-0.5">
                  Clinicians review and approve feedback before students see it.
                </p>
              </div>
            </li>
          </ol>
        </section>

        {/* Who We Are */}
        <section className="reveal reveal-2 border-t border-rule pt-14 grid grid-cols-1 gap-8 lg:grid-cols-12 items-start">
          <div className="lg:col-span-4">
            <p className="type-label text-accent">Who we are</p>
            <h2 className="type-heading mt-2">Built for medical education.</h2>
          </div>
          <div className="lg:col-span-8">
            <p className="text-base leading-[1.75] text-ink-muted max-w-2xl">
              Medside is a clinical training platform built for medical schools, clerkship
              directors, and students. We make it simple for students to get more bedside
              interviewing practice while keeping faculty fully in charge of assessment.
            </p>
          </div>
        </section>

        {/* What We Do */}
        <section className="reveal reveal-3 border-t border-rule pt-14 space-y-10">
          <div>
            <p className="type-label text-accent">What we do</p>
            <h2 className="type-heading mt-2">Simple practice from interview to feedback.</h2>
          </div>

          <div className="grid grid-cols-1 gap-10 md:grid-cols-3">
            <div className="space-y-2">
              <h3 className="font-serif text-xl text-ink">On-demand voice patients</h3>
              <p className="text-sm leading-relaxed text-ink-muted">
                Students talk with realistic patient scenarios anytime, then summarize their
                reasoning in a brief clinical note.
              </p>
            </div>
            <div className="space-y-2">
              <h3 className="font-serif text-xl text-ink">Word-for-word evidence</h3>
              <p className="text-sm leading-relaxed text-ink-muted">
                Each checklist item points to the exact moment in the conversation or note so
                nothing is guessed.
              </p>
            </div>
            <div className="space-y-2">
              <h3 className="font-serif text-xl text-ink">Faculty-controlled release</h3>
              <p className="text-sm leading-relaxed text-ink-muted">
                Faculty review, edit, and add coaching notes before any feedback is shared with the
                student.
              </p>
            </div>
          </div>
        </section>

        {/* Why Choose Medside */}
        <section className="reveal reveal-4 border-t border-rule pt-14 space-y-10">
          <div>
            <p className="type-label text-accent">Why Medside</p>
            <h2 className="type-heading mt-2">Designed for institutional trust.</h2>
          </div>

          <div className="grid grid-cols-1 gap-10 md:grid-cols-3">
            <div className="space-y-2">
              <h3 className="font-serif text-xl text-ink">No black-box scoring</h3>
              <p className="text-sm leading-relaxed text-ink-muted">
                Every finding is backed by a direct quote from the encounter, with clear flags when
                human judgment is needed.
              </p>
            </div>
            <div className="space-y-2">
              <h3 className="font-serif text-xl text-ink">Respects faculty time</h3>
              <p className="text-sm leading-relaxed text-ink-muted">
                Reviews are organized around what needs attention so attending clinicians can finish
                an encounter in minutes.
              </p>
            </div>
            <div className="space-y-2">
              <h3 className="font-serif text-xl text-ink">Fits your curriculum</h3>
              <p className="text-sm leading-relaxed text-ink-muted">
                Schools author their own cases, set their own rubrics, and control student consent
                from day one.
              </p>
            </div>
          </div>
        </section>
      </main>

      <footer className="mx-auto w-full max-w-6xl px-6 sm:px-10">
        <div className="flex flex-wrap items-baseline justify-between gap-4 border-t border-rule py-6 text-xs text-ink-muted">
          <span>Medside · medside.ai</span>
          <span>Formative clinical reasoning practice</span>
        </div>
      </footer>
    </div>
  );
}

function FacultyLogin() {
  const [facultyId, setFacultyId] = useState("");
  const [facultyCode, setFacultyCode] = useState("");
  const [error, setError] = useState("");
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!facultyId.trim() || !facultyCode.trim()) {
      setError("Enter both your faculty name/ID and institutional access code.");
      return;
    }
    setError("");
    try {
      const auth = await api.loginFaculty(facultyId.trim(), facultyCode.trim());
      sessionStorage.setItem("crs_faculty_token", auth.token);
      sessionStorage.setItem("crs_faculty_id", auth.faculty_id);
      sessionStorage.setItem("crs_faculty_code", facultyCode.trim());
      navigate("/faculty/queue");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      if (msg.startsWith("403:")) {
        setError("Invalid institutional access code.");
        return;
      }
      sessionStorage.setItem("crs_faculty_id", facultyId.trim());
      sessionStorage.setItem("crs_faculty_code", facultyCode.trim());
      navigate("/faculty/queue");
    }
  };

  return (
    <div className="min-h-screen bg-paper flex flex-col">
      <header className="border-b border-rule bg-paper-elevated px-6 py-4 flex items-center justify-between">
        <MedsideLogo />
        <Link to="/student" className="link-rule text-xs text-ink-muted hover:text-ink">
          Student Portal
        </Link>
      </header>

      <main className="flex-1 flex items-center justify-center px-5 py-16">
        <form
          onSubmit={handleSubmit}
          className="mx-auto w-full max-w-md border border-rule bg-paper-elevated p-8 sm:p-10 space-y-6 reveal reveal-1"
        >
          <div className="space-y-1.5 text-center">
            <p className="type-label text-accent">Faculty Portal</p>
            <h1 className="type-heading">Faculty sign in</h1>
            <p className="text-sm text-ink-muted">
              Your name appears on feedback you release to students.
            </p>
          </div>

          <div className="space-y-4">
            <label className="block space-y-1.5">
              <span className="text-xs text-ink-muted">Faculty Name or ID</span>
              <input
                type="text"
                value={facultyId}
                onChange={(e) => setFacultyId(e.target.value)}
                placeholder="e.g. Dr. Elena Vance, MD"
                autoFocus
                className="w-full border border-rule-strong bg-paper px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs text-ink-muted">Institutional Access Code</span>
              <input
                type="password"
                value={facultyCode}
                onChange={(e) => setFacultyCode(e.target.value)}
                placeholder="Enter institutional code"
                className="w-full border border-rule-strong bg-paper px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
              />
            </label>
          </div>

          {error && <p className="text-xs text-highlight">{error}</p>}

          <div className="flex items-center justify-between pt-2">
            <Link to="/" className="link-rule text-xs text-ink-muted hover:text-ink">
              Back
            </Link>
            <Button type="submit" variant="primary">
              Open Review Queue
            </Button>
          </div>
        </form>
      </main>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/student" element={<StudentLogin />} />
        <Route path="/student/hub" element={<StudentHub />} />
        <Route path="/student/encounter/:caseId" element={<StudentEncounterFlow />} />
        <Route path="/student/feedback/:encounterId" element={<StudentFeedback />} />
        <Route path="/faculty" element={<FacultyLogin />} />
        <Route path="/faculty/queue" element={<FacultyQueue />} />
        <Route path="/faculty/cases" element={<FacultyCases />} />
        <Route path="/faculty/review/:encounterId" element={<FacultyVerifier />} />
      </Routes>
    </BrowserRouter>
  );
}

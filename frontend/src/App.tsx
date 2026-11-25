import { useState } from "react";
import { BrowserRouter, Link, Route, Routes, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { MedsideLogo } from "@/components/ui/MedsideLogo";
import { CapabilityDiagram } from "@/components/landing/CapabilityDiagram";
import { LandingFaq } from "@/components/landing/LandingFaq";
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
      <header className="border-b border-accent/35 bg-paper/95 backdrop-blur-[2px] sticky top-0 z-20">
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
        <section className="reveal reveal-1 grid grid-cols-1 gap-12 lg:grid-cols-12 items-center">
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

          <div className="lg:col-span-5 border-t border-accent/45 pt-6 lg:border-t-0 lg:border-l lg:border-accent/45 lg:pl-10 lg:pt-0 space-y-3">
            <p className="type-label text-accent">Built for medical schools</p>
            <p className="font-serif text-xl text-ink leading-snug">
              On-demand standardized patient interviews with word-for-word evidence and full
              faculty oversight.
            </p>
            <a href="#faq" className="link-rule text-sm text-ink-muted hover:text-ink pt-1">
              Read how it works ↓
            </a>
          </div>
        </section>

        {/* Colorful Capability Centerpiece */}
        <CapabilityDiagram />
      </main>

      {/* Full-bleed Dark Navy FAQ */}
      <LandingFaq />

      <footer className="w-full bg-[#0F2942] text-[#94A3B8]">
        <div className="mx-auto max-w-6xl px-6 sm:px-10 flex flex-wrap items-baseline justify-between gap-4 border-t border-white/15 py-6 text-xs">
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

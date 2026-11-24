import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { MedsideLogo } from "@/components/ui/MedsideLogo";
import { api } from "@/lib/api";

export function StudentLogin() {
  const [studentId, setStudentId] = useState("");
  const [cohortCode, setCohortCode] = useState("");
  const [error, setError] = useState("");
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedId = studentId.trim();
    if (!cleanedId) {
      setError("Enter your unique student ID or institutional email to sign in.");
      return;
    }
    const cleanedCohort = cohortCode.trim() || "UNASSIGNED";
    sessionStorage.setItem("crs_student_id", cleanedId);
    sessionStorage.setItem("crs_student_cohort", cleanedCohort);
    try {
      const auth = await api.loginStudent(cleanedId, cleanedCohort);
      sessionStorage.setItem("crs_student_token", auth.token);
    } catch {
      // Offline local fallback
    }
    navigate("/student/hub");
  };

  return (
    <div className="min-h-screen bg-paper flex flex-col">
      <header className="border-b border-rule bg-paper-elevated px-5 sm:px-8 py-4 flex items-center justify-between">
        <MedsideLogo />
        <Link
          to="/faculty"
          className="link-rule text-xs font-stamp uppercase tracking-wider text-ink-muted hover:text-ink"
        >
          Faculty Sign In
        </Link>
      </header>

      <main className="flex-1 flex items-center justify-center px-5 py-16">
        <form
          onSubmit={handleSubmit}
          className="mx-auto w-full max-w-md border border-rule bg-paper-elevated p-8 sm:p-10 space-y-6 reveal reveal-1"
        >
          <div className="space-y-1.5 text-center">
            <p className="type-label text-accent">Student Portal</p>
            <h1 className="type-heading">Student sign in</h1>
            <p className="text-sm leading-relaxed text-ink-muted">
              Sign in with your unique student identifier to access faculty-assigned stations,
              enter an encounter code, or build a custom practice case.
            </p>
          </div>

          <div className="space-y-4">
            <label className="block space-y-1.5">
              <span className="font-stamp text-xs uppercase tracking-wider text-ink-muted">
                Student ID or Institutional Email
              </span>
              <input
                type="text"
                value={studentId}
                onChange={(e) => setStudentId(e.target.value)}
                placeholder="e.g. jsmith@med.edu or STU-2041"
                autoFocus
                className="w-full border border-rule-strong bg-paper px-3 py-2.5 text-sm font-stamp text-ink focus:border-accent focus:outline-none"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="font-stamp text-xs uppercase tracking-wider text-ink-muted">
                Cohort Code <span className="text-ink-muted/70">(Optional)</span>
              </span>
              <input
                type="text"
                value={cohortCode}
                onChange={(e) => setCohortCode(e.target.value)}
                placeholder="e.g. MS2-FALL"
                className="w-full border border-rule-strong bg-paper px-3 py-2.5 text-sm font-stamp text-ink focus:border-accent focus:outline-none"
              />
            </label>
          </div>

          {error && <p className="text-xs font-stamp text-highlight">{error}</p>}

          <div className="flex items-center justify-between pt-2">
            <Link
              to="/"
              className="link-rule text-xs font-stamp uppercase tracking-wider text-ink-muted"
            >
              Back
            </Link>
            <Button type="submit" variant="primary">
              Sign In to Hub
            </Button>
          </div>
        </form>
      </main>
    </div>
  );
}

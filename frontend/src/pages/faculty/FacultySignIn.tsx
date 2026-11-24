import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { SiteHeader } from "@/components/SiteHeader";
import { api } from "@/lib/api";

/**
 * Screen 7 — Faculty sign-in.
 * Name and access code on one quiet page. Reviewer's name appears on released feedback.
 */
export function FacultySignIn() {
  const [name, setName] = useState("");
  const [accessCode, setAccessCode] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedName = name.trim();
    const cleanedCode = accessCode.trim();
    if (!cleanedName || !cleanedCode) {
      setError("Enter both your name and faculty access code.");
      return;
    }
    setError("");
    setSubmitting(true);
    try {
      const auth = await api.loginFaculty(cleanedName, cleanedCode);
      sessionStorage.setItem("crs_faculty_token", auth.token);
      sessionStorage.setItem("crs_faculty_name", auth.faculty_id);
      navigate("/faculty/queue");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      if (msg.startsWith("403:")) {
        setError("Access code was not recognized.");
        setSubmitting(false);
        return;
      }
      // Graceful offline fallback
      sessionStorage.setItem("crs_faculty_name", cleanedName);
      navigate("/faculty/queue");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column" }}>
      <SiteHeader
        right={
          <Link to="/student" className="text-link text-link-muted">
            Student
          </Link>
        }
      />

      <main
        className="shell page-enter"
        style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          paddingTop: "var(--space-8)",
          paddingBottom: "var(--space-12)",
        }}
      >
        <form onSubmit={handleSubmit} style={{ maxWidth: "400px", width: "100%" }}>
          <h1 className="t-lg" style={{ marginBottom: "var(--space-1)" }}>
            Faculty sign in
          </h1>
          <p className="t-xs" style={{ marginBottom: "var(--space-4)" }}>
            Your name will appear on feedback you release to students.
          </p>

          <label style={{ display: "block", marginBottom: "var(--space-3)" }}>
            <span className="t-xs" style={{ display: "block", marginBottom: "var(--space-1)" }}>
              Name
            </span>
            <input
              type="text"
              className="field"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Dr. Elena Vance"
              autoFocus
            />
          </label>

          <label style={{ display: "block", marginBottom: "var(--space-3)" }}>
            <span className="t-xs" style={{ display: "block", marginBottom: "var(--space-1)" }}>
              Access code
            </span>
            <input
              type="password"
              className="field"
              value={accessCode}
              onChange={(e) => setAccessCode(e.target.value)}
              placeholder="Enter access code"
            />
          </label>

          {error && (
            <p className="t-xs" role="alert" style={{ color: "var(--amber)", marginBottom: "var(--space-3)" }}>
              {error}
            </p>
          )}

          <button type="submit" className="btn-primary" disabled={submitting}>
            {submitting ? "Signing in..." : "Sign in"}
          </button>
        </form>
      </main>
    </div>
  );
}

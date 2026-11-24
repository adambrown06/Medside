import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { SiteHeader } from "@/components/SiteHeader";
import { api } from "@/lib/api";

/**
 * Screen 2a — Student sign-in.
 * Short anonymous student code field and one primary button.
 */
export function StudentSignIn() {
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = code.trim();
    if (!cleaned) {
      setError("Enter your student code to continue.");
      return;
    }
    setError("");
    setSubmitting(true);
    sessionStorage.setItem("crs_student_code", cleaned);
    try {
      const auth = await api.loginStudent(cleaned, "");
      sessionStorage.setItem("crs_student_token", auth.token);
    } catch {
      // Offline local fallback
    } finally {
      setSubmitting(false);
    }
    navigate("/student/stations");
  };

  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column" }}>
      <SiteHeader
        right={
          <Link to="/faculty" className="text-link text-link-muted">
            Faculty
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
            Student sign in
          </h1>
          <p className="t-xs" style={{ marginBottom: "var(--space-4)" }}>
            Use your anonymous student code. Real names are not stored.
          </p>

          <label style={{ display: "block", marginBottom: "var(--space-3)" }}>
            <span className="t-xs" style={{ display: "block", marginBottom: "var(--space-1)" }}>
              Student code
            </span>
            <input
              type="text"
              className="field"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="S-4182"
              autoFocus
              autoComplete="off"
            />
          </label>

          {error && (
            <p className="t-xs" role="alert" style={{ color: "var(--amber)", marginBottom: "var(--space-3)" }}>
              {error}
            </p>
          )}

          <button type="submit" className="btn-primary" disabled={submitting}>
            {submitting ? "Signing in..." : "Continue"}
          </button>
        </form>
      </main>
    </div>
  );
}

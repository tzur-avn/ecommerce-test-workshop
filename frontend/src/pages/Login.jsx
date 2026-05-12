import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  function handleChange(e) {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await login(form);
      navigate("/");
    } catch (err) {
      setError(err.response?.data?.detail ?? "Login failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={styles.page}>
      <form onSubmit={handleSubmit} style={styles.card}>
        <h1 style={styles.title}>Sign In</h1>
        <p style={styles.subtitle}>to continue to the Store</p>

        {error && <p data-testid="form-error" style={styles.error}>{error}</p>}

        <div style={styles.field}>
          <label htmlFor="login-email" style={styles.label}>Email</label>
          <input
            id="login-email"
            name="email"
            type="email"
            autoComplete="email"
            required
            value={form.email}
            onChange={handleChange}
            style={styles.input}
          />
        </div>

        <div style={styles.field}>
          <label htmlFor="login-password" style={styles.label}>Password</label>
          <input
            id="login-password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            value={form.password}
            onChange={handleChange}
            style={styles.input}
          />
        </div>

        <button type="submit" disabled={loading} style={styles.button}>
          {loading ? "Signing in…" : "Sign In"}
        </button>

        <p style={styles.footer}>
          Don't have an Apple ID?{" "}
          <Link to="/register" style={styles.link}>Create one</Link>
        </p>
      </form>
    </div>
  );
}

const styles = {
  page: { minHeight: "calc(100vh - 52px)", display: "flex", alignItems: "center", justifyContent: "center", padding: "40px 22px" },
  card: {
    background: "#fff",
    padding: "40px 40px 32px",
    borderRadius: "18px",
    boxShadow: "0 2px 20px rgba(0,0,0,0.1)",
    width: "100%",
    maxWidth: "400px",
    display: "flex",
    flexDirection: "column",
    gap: "16px",
  },
  title: { fontSize: "28px", fontWeight: 700, letterSpacing: "-0.3px", color: "#1d1d1f", textAlign: "center", marginBottom: 0 },
  subtitle: { fontSize: "15px", color: "#6e6e73", textAlign: "center", marginTop: "-8px" },
  field: { display: "flex", flexDirection: "column", gap: "6px" },
  label: { fontSize: "13px", fontWeight: 500, color: "#1d1d1f" },
  input: {
    padding: "12px 16px",
    background: "#f5f5f7",
    border: "none",
    borderRadius: "12px",
    fontSize: "15px",
    color: "#1d1d1f",
    outline: "none",
  },
  button: {
    marginTop: "4px",
    padding: "14px",
    background: "#0071e3",
    color: "#fff",
    border: "none",
    borderRadius: "980px",
    fontSize: "17px",
    cursor: "pointer",
    fontWeight: 500,
  },
  error: { color: "#ff3b30", fontSize: "13px", margin: 0, textAlign: "center" },
  footer: { textAlign: "center", fontSize: "13px", color: "#6e6e73", marginTop: "4px" },
  link: { color: "#0071e3", fontWeight: 500 },
};

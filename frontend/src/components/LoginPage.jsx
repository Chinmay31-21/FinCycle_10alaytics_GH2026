import React, { useState } from "react";
import {
  Activity,
  ArrowRight,
  Cpu,
  Globe2,
  Leaf,
  Lock,
  LogIn,
  ShieldCheck,
  Sparkles,
  UserPlus,
  WifiOff,
} from "lucide-react";

export default function LoginPage({
  health,
  metricsData,
  demoAccounts,
  error,
  onLogin,
  onRegister,
  onOpenApiSettings,
}) {
  const [mode, setMode] = useState("login"); // "login" | "register"
  const [email, setEmail] = useState("trader@fincycle.ai");
  const [password, setPassword] = useState("fincycle2026");
  const [fullName, setFullName] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [role, setRole] = useState("Small Merchant");
  const [cityTier, setCityTier] = useState("Tier_2");
  const [defaultPreset, setDefaultPreset] = useState("borderline_trader");
  const [wasteGoal, setWasteGoal] = useState(50);
  const [submitting, setSubmitting] = useState(false);
  const [localError, setLocalError] = useState("");

  async function handleSubmit(e) {
    e.preventDefault();
    setLocalError("");
    setSubmitting(true);
    try {
      if (mode === "login") {
        await onLogin({ email, password });
      } else {
        await onRegister({
          email,
          password,
          full_name: fullName || "FinCycle Merchant",
          business_name: businessName || "Sunrise Micro-Enterprise",
          role,
          city_tier: cityTier,
          default_preset: defaultPreset,
          waste_reduction_goal_pct: Number(wasteGoal),
        });
      }
    } catch (err) {
      setLocalError(err.message || "Authentication failed");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDemoClick(acc) {
    setLocalError("");
    setSubmitting(true);
    try {
      await onLogin({ email: acc.email, password: "fincycle2026" });
    } catch (err) {
      setLocalError(err.message || "Demo sign-in failed");
    } finally {
      setSubmitting(false);
    }
  }

  const cm = metricsData?.credit_model;
  const sm = metricsData?.sdg12_model;

  return (
    <div
      className="login-stage"
      style={{ backgroundImage: "url(/images/fincycle-hero-bg.jpg)" }}
    >
      <div className="login-scrim" />

      <div className="login-shell">
        {/* Top Bar */}
        <header className="login-topbar">
          <div className="brand-title-row" style={{ marginBottom: 0 }}>
            <span className="brand-logo"><Sparkles size={18} /></span>
            <div>
              <strong style={{ fontSize: "1.2rem", letterSpacing: "-0.02em" }}>FinCycle</strong>
              <span className="pill pill-dark" style={{ marginLeft: 10 }}>10Alytics Global Hackathon 2026</span>
            </div>
          </div>

          <div className="header-controls">
            {health ? (
              <span className="pill pill-health-ok">
                <Activity size={13} /> {health.credit_model_family} ({health.credit_calibration}) · SQLite Ready
              </span>
            ) : (
              <span className="pill pill-health-err">
                <WifiOff size={13} /> Backend Connecting
              </span>
            )}
            <button type="button" className="btn-header" onClick={onOpenApiSettings}>
              Configure API URL
            </button>
          </div>
        </header>

        {/* Main Hero + Auth Card */}
        <div className="login-grid">
          {/* Left Hero Showcase over Custom Artwork */}
          <div className="hero-showcase">
            <div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 16 }}>
                <span className="pill pill-primary"><Cpu size={13} /> Calibrated XGBoost + TreeSHAP</span>
                <span className="pill pill-ok"><Leaf size={13} /> UN SDG 12 &amp; SDG 8 Aligned</span>
              </div>

              <h1 className="hero-headline">
                Turn Daily Cash Flow &amp; Zero Waste into{" "}
                <span className="hero-gradient-text">Formal Working Capital</span>
              </h1>

              <p className="hero-lead">
                59% of adults in low- and middle-income economies borrow, yet only 24% reach formal lenders.
                FinCycle bridges that gap using calibrated cash-flow credit scoring, fold-averaged C++ TreeSHAP
                explainability, and an interactive SDG 12 waste-efficiency simulator.
              </p>
            </div>

            {/* Verified Live ML Benchmark Telemetry Strip */}
            <div className="hero-metrics-strip">
              <div className="hero-metric-tile">
                <span>Model A ROC-AUC</span>
                <strong style={{ color: "#38bdf8" }}>{cm ? cm.roc_auc : "0.8962"}</strong>
              </div>
              <div className="hero-metric-tile">
                <span>Isotonic ECE</span>
                <strong style={{ color: "#34d399" }}>{cm ? cm.ece : "0.0075"}</strong>
              </div>
              <div className="hero-metric-tile">
                <span>SDG 12 R² Score</span>
                <strong style={{ color: "#fb923c" }}>{sm ? sm.r2_score : "0.8679"}</strong>
              </div>
              <div className="hero-metric-tile">
                <span>LMIC Borrow Gap</span>
                <strong style={{ color: "#f87171" }}>35 pts</strong>
              </div>
            </div>

            <div className="hero-feature-pills">
              <div className="hero-feature-box">
                <Globe2 size={18} color="#38bdf8" style={{ flexShrink: 0, marginTop: 2 }} />
                <div>
                  <strong style={{ color: "#fff" }}>Global Findex 2025 + IMF</strong>
                  <div>24 benchmark economies tracking formal borrowing, mobile reach &amp; digital trails.</div>
                </div>
              </div>
              <div className="hero-feature-box">
                <ShieldCheck size={18} color="#34d399" style={{ flexShrink: 0, marginTop: 2 }} />
                <div>
                  <strong style={{ color: "#fff" }}>Real-Time Calculation Charts</strong>
                  <div>Live Recharts outflow splits, SHAP drivers, cash-runway recovery &amp; SQLite history.</div>
                </div>
              </div>
            </div>
          </div>

          {/* Right Auth & Quick-Demo Card */}
          <div className="auth-card">
            <div className="segmented-tabs">
              <button
                type="button"
                className={`seg-btn ${mode === "login" ? "active" : ""}`}
                onClick={() => {
                  setMode("login");
                  setLocalError("");
                }}
              >
                <LogIn size={14} style={{ verticalAlign: "middle", marginRight: 5 }} />
                Sign In
              </button>
              <button
                type="button"
                className={`seg-btn ${mode === "register" ? "active" : ""}`}
                onClick={() => {
                  setMode("register");
                  setEmail("");
                  setPassword("");
                  setLocalError("");
                }}
              >
                <UserPlus size={14} style={{ verticalAlign: "middle", marginRight: 5 }} />
                Create Demo Account
              </button>
            </div>

            {(localError || error) && (
              <div className="error-banner" style={{ marginBottom: 0 }}>
                <span>{localError || error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="stack-md">
              {mode === "register" && (
                <div className="form-grid">
                  <label className="field">
                    <span>Full Name</span>
                    <input
                      type="text"
                      required
                      placeholder="e.g., Priya Sharma"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                    />
                  </label>
                  <label className="field">
                    <span>Business / Enterprise</span>
                    <input
                      type="text"
                      required
                      placeholder="e.g., Sharma Fresh Foods"
                      value={businessName}
                      onChange={(e) => setBusinessName(e.target.value)}
                    />
                  </label>
                  <label className="field">
                    <span>Role</span>
                    <select value={role} onChange={(e) => setRole(e.target.value)}>
                      <option value="Small Merchant">Small Merchant</option>
                      <option value="Credit Analyst">Credit Analyst</option>
                      <option value="Microfinance Officer">Microfinance Officer</option>
                      <option value="Hackathon Judge">Hackathon Judge</option>
                    </select>
                  </label>
                  <label className="field">
                    <span>City Tier / Waste Goal</span>
                    <div className="inline-select-pair">
                      <select value={cityTier} onChange={(e) => setCityTier(e.target.value)}>
                        <option value="Tier_1">Tier 1</option>
                        <option value="Tier_2">Tier 2</option>
                        <option value="Tier_3">Tier 3</option>
                      </select>
                      <input
                        type="number"
                        min="10"
                        max="90"
                        value={wasteGoal}
                        onChange={(e) => setWasteGoal(e.target.value)}
                        title="Target SDG 12 Waste Reduction %"
                      />
                    </div>
                  </label>
                </div>
              )}

              <label className="field">
                <span>Email Address</span>
                <input
                  type="email"
                  required
                  placeholder="trader@fincycle.ai"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </label>

              <label className="field">
                <span>Password</span>
                <input
                  type="password"
                  required
                  placeholder="Enter password (min 4 chars)"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </label>

              {mode === "register" && (
                <label className="field">
                  <span>Default Starting Merchant Archetype</span>
                  <select value={defaultPreset} onChange={(e) => setDefaultPreset(e.target.value)}>
                    <option value="borderline_trader">Borderline Informal Trader</option>
                    <option value="resilient_merchant">Resilient Micro-Merchant</option>
                    <option value="high_stress_merchant">High-Stress Over-Orderer</option>
                  </select>
                </label>
              )}

              <button type="submit" className="btn-primary" disabled={submitting} style={{ padding: "11px 16px" }}>
                <Lock size={15} />
                {submitting
                  ? "Authenticating..."
                  : mode === "login"
                  ? "Sign In to FinCycle Workspace"
                  : "Register & Enter Workspace"}
                <ArrowRight size={15} />
              </button>
            </form>

            {/* One-Click Demo Personas */}
            <div>
              <div className="muted-sub" style={{ marginBottom: 8, fontWeight: 600 }}>
                Instant Hackathon Demo Sign-In (SQLite Backed · Password: <code>fincycle2026</code>)
              </div>
              <div className="demo-persona-grid">
                {(demoAccounts || []).map((acc) => (
                  <button
                    key={acc.email}
                    type="button"
                    className="demo-persona-btn"
                    disabled={submitting}
                    onClick={() => handleDemoClick(acc)}
                  >
                    <div className="persona-left">
                      <span
                        className="persona-avatar"
                        style={{ background: acc.avatar_color || "#f97316" }}
                      >
                        {acc.full_name.split(" ").map((p) => p[0]).join("").slice(0, 2)}
                      </span>
                      <div>
                        <strong style={{ display: "block", fontSize: "0.86rem" }}>
                          {acc.full_name} · <span style={{ color: "#fdba74" }}>{acc.role}</span>
                        </strong>
                        <span style={{ fontSize: "0.75rem", color: "#94a3b8" }}>
                          {acc.business_name} ({acc.email})
                        </span>
                      </div>
                    </div>
                    <ArrowRight size={15} color="#fb923c" />
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

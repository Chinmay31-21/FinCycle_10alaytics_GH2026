import React, { useEffect, useState } from "react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Award, CheckCircle2, Compass, LogOut, Save, ShieldCheck, Sliders, TrendingUp, User } from "lucide-react";

const AVATAR_COLORS = [
  { name: "Solar Orange", value: "#f97316" },
  { name: "Emerald Green", value: "#10b981" },
  { name: "Cobalt Blue", value: "#3b82f6" },
  { name: "Crimson Red", value: "#ef4444" },
];

export default function ProfileTab({
  user,
  assessments,
  sessionCalculations,
  presets,
  onSaveProfile,
  onLogout,
  onNavigateTab,
}) {
  const [fullName, setFullName] = useState(user?.full_name || "");
  const [businessName, setBusinessName] = useState(user?.business_name || "");
  const [role, setRole] = useState(user?.role || "Small Merchant");
  const [cityTier, setCityTier] = useState(user?.city_tier || "Tier_2");
  const [defaultPreset, setDefaultPreset] = useState(user?.default_preset || "borderline_trader");
  const [goalPct, setGoalPct] = useState(user?.waste_reduction_goal_pct ?? 50);
  const [avatarColor, setAvatarColor] = useState(user?.avatar_color || "#f97316");
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState("");

  useEffect(() => {
    if (!user) return;
    setFullName(user.full_name || "");
    setBusinessName(user.business_name || "");
    setRole(user.role || "Small Merchant");
    setCityTier(user.city_tier || "Tier_2");
    setDefaultPreset(user.default_preset || "borderline_trader");
    setGoalPct(user.waste_reduction_goal_pct ?? 50);
    setAvatarColor(user.avatar_color || "#f97316");
  }, [user]);

  const userAssessments = (assessments || []).filter(
    (a) => !user?.email || a.user_email === user.email || a.user_email === "demo@fincycle.ai"
  );

  const avgCredit = userAssessments.length
    ? (
        userAssessments.reduce((acc, a) => acc + Number(a.formal_credit_readiness_pct || 0), 0) /
        userAssessments.length
      ).toFixed(1)
    : sessionCalculations.length
    ? (
        sessionCalculations.reduce((acc, c) => acc + c.credit_readiness, 0) / sessionCalculations.length
      ).toFixed(1)
    : "—";

  const avgSdg12 = userAssessments.length
    ? (
        userAssessments.reduce((acc, a) => acc + Number(a.sdg12_efficiency_score || 0), 0) /
        userAssessments.length
      ).toFixed(1)
    : sessionCalculations.length
    ? (
        sessionCalculations.reduce((acc, c) => acc + c.sdg12_score, 0) / sessionCalculations.length
      ).toFixed(1)
    : "—";

  const totalAnnualSavings = userAssessments.length
    ? Math.round(
        userAssessments.reduce((acc, a) => acc + Number(a.predicted_monthly_waste || 0) * 12, 0)
      ).toLocaleString()
    : sessionCalculations.length
    ? Math.round(
        sessionCalculations.reduce((acc, c) => acc + Number(c.annual_waste || 0), 0)
      ).toLocaleString()
    : "0";

  // Combine persisted SQLite runs + live session calculations for a live Recharts timeline
  const chartSeries =
    userAssessments.length > 0
      ? [...userAssessments].reverse().map((a, idx) => ({
          name: `#${a.id}`,
          label: a.profile_label,
          creditReadiness: Number(a.formal_credit_readiness_pct),
          sdg12Score: Number(a.sdg12_efficiency_score),
          idx,
        }))
      : sessionCalculations.map((c) => ({
          name: c.step,
          label: c.label,
          creditReadiness: c.credit_readiness,
          sdg12Score: c.sdg12_score,
        }));

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    setToast("");
    try {
      await onSaveProfile({
        full_name: fullName,
        business_name: businessName,
        role,
        city_tier: cityTier,
        default_preset: defaultPreset,
        waste_reduction_goal_pct: Number(goalPct),
        avatar_color: avatarColor,
      });
      setToast("Profile saved to SQLite (users table)");
    } finally {
      setSaving(false);
    }
  }

  const initials = (fullName || user?.full_name || "FC")
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <section className="stack-lg">
      {/* Top Profile Banner */}
      <div className="card card-glow-orange">
        <div className="profile-banner">
          <div className="profile-identity">
            <div className="profile-avatar-lg" style={{ background: avatarColor }}>
              {initials}
            </div>
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                <h2 style={{ marginBottom: 0, fontSize: "1.3rem" }}>{user?.full_name}</h2>
                <span className="pill pill-primary">{user?.role}</span>
                <span className="pill pill-blue">{user?.city_tier}</span>
              </div>
              <p className="muted-sub" style={{ marginTop: 4 }}>
                <strong>{user?.business_name}</strong> · {user?.email} · SDG 12 Target:{" "}
                <strong style={{ color: "#34d399" }}>{user?.waste_reduction_goal_pct}% Waste Cut</strong>
              </p>
            </div>
          </div>

          <div className="header-controls">
            <button type="button" className="btn-secondary" onClick={() => onNavigateTab("scorer")}>
              <Compass size={15} /> Open Dual Scorer
            </button>
            <button type="button" className="btn-secondary" onClick={() => onNavigateTab("simulator")}>
              <Sliders size={15} /> Open Simulator
            </button>
            <button type="button" className="btn-mini-danger" style={{ padding: "9px 14px" }} onClick={onLogout}>
              <LogOut size={15} /> Sign Out
            </button>
          </div>
        </div>
      </div>

      {/* 4 Profile Summary KPIs */}
      <div className="grid-4">
        <div className="kpi-card">
          <div className="kpi-head">
            <span className="kpi-label">Saved SQLite Runs</span>
            <span className="kpi-icon kpi-icon-orange"><User size={16} /></span>
          </div>
          <div className="kpi-value">{userAssessments.length}</div>
          <div className="kpi-sub">Session live calculations: {sessionCalculations.length}</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-head">
            <span className="kpi-label">Avg Credit Readiness</span>
            <span className="kpi-icon kpi-icon-blue"><TrendingUp size={16} /></span>
          </div>
          <div className="kpi-value" style={{ color: "#38bdf8" }}>{avgCredit}%</div>
          <div className="kpi-sub">Calibrated XGBoost probability mean</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-head">
            <span className="kpi-label">Avg SDG 12 Score</span>
            <span className="kpi-icon kpi-icon-green"><Award size={16} /></span>
          </div>
          <div className="kpi-value" style={{ color: "#34d399" }}>{avgSdg12}</div>
          <div className="kpi-sub">Out of 100 efficiency index</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-head">
            <span className="kpi-label">Recoverable Value Tracked</span>
            <span className="kpi-icon kpi-icon-red"><ShieldCheck size={16} /></span>
          </div>
          <div className="kpi-value">{totalAnnualSavings}</div>
          <div className="kpi-sub">Annual waste recovery capacity</div>
        </div>
      </div>

      <div className="grid-2">
        {/* Editable Account Form */}
        <form className="card" onSubmit={handleSubmit}>
          <h3>Account &amp; Workspace Preferences (SQLite Persisted)</h3>
          <p className="muted-sub" style={{ marginBottom: 14 }}>
            Customize merchant persona details, badge accent color, and SDG 12 target stored in <code>fincycle.db</code>.
          </p>

          <div className="form-grid">
            <label className="field">
              <span>Full Name</span>
              <input type="text" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
            </label>

            <label className="field">
              <span>Business / Organization Name</span>
              <input type="text" value={businessName} onChange={(e) => setBusinessName(e.target.value)} required />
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
              <span>City Tier</span>
              <select value={cityTier} onChange={(e) => setCityTier(e.target.value)}>
                <option value="Tier_1">Tier_1</option>
                <option value="Tier_2">Tier_2</option>
                <option value="Tier_3">Tier_3</option>
              </select>
            </label>

            <label className="field">
              <span>Default Merchant Preset</span>
              <select value={defaultPreset} onChange={(e) => setDefaultPreset(e.target.value)}>
                {Object.entries(presets || {}).map(([key, p]) => (
                  <option key={key} value={key}>
                    {p.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="field">
              <span>SDG 12 Waste Cut Target ({goalPct}%)</span>
              <input
                type="range"
                min="10"
                max="90"
                step="5"
                value={goalPct}
                onChange={(e) => setGoalPct(Number(e.target.value))}
                style={{ accentColor: "#f97316", padding: 0 }}
              />
            </label>
          </div>

          <div style={{ marginTop: 14 }}>
            <div className="field" style={{ marginBottom: 8 }}>
              <span>Metallic Avatar Accent</span>
            </div>
            <div className="preset-pills">
              {AVATAR_COLORS.map((c) => (
                <button
                  key={c.value}
                  type="button"
                  className={`pill-btn ${avatarColor === c.value ? "active" : ""}`}
                  style={
                    avatarColor === c.value
                      ? { background: c.value, borderColor: "#fff" }
                      : {}
                  }
                  onClick={() => setAvatarColor(c.value)}
                >
                  {c.name}
                </button>
              ))}
            </div>
          </div>

          {toast && (
            <div className="save-toast" style={{ marginTop: 14 }}>
              <CheckCircle2 size={15} /> {toast}
            </div>
          )}

          <div style={{ marginTop: 16 }}>
            <button type="submit" className="btn-primary" disabled={saving}>
              <Save size={15} /> {saving ? "Saving..." : "Save Profile Changes"}
            </button>
          </div>
        </form>

        {/* Real-Time Profile Trajectory Chart */}
        <div className="card card-glow-blue">
          <h3>Real-Time Calculation &amp; Assessment Trajectory</h3>
          <p className="muted-sub" style={{ marginBottom: 12 }}>
            Plots calibrated Credit Readiness (%) vs. SDG 12 Waste Efficiency across your saved SQLite runs and live calculations.
          </p>

          {chartSeries.length > 0 ? (
            <div className="chart-wrap">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartSeries} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
                  <CartesianGrid stroke="rgba(255,255,255,0.08)" strokeDasharray="3 3" />
                  <XAxis dataKey="name" stroke="#94a3b8" fontSize={12} />
                  <YAxis domain={[0, 100]} stroke="#94a3b8" fontSize={12} />
                  <Tooltip
                    contentStyle={{
                      background: "#090d16",
                      border: "1px solid rgba(249,115,22,0.45)",
                      borderRadius: 10,
                      color: "#fff",
                      fontSize: 12,
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Line
                    type="monotone"
                    dataKey="creditReadiness"
                    name="Credit Readiness %"
                    stroke="#38bdf8"
                    strokeWidth={3}
                    dot={{ r: 4, fill: "#38bdf8" }}
                    activeDot={{ r: 6 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="sdg12Score"
                    name="SDG 12 Score"
                    stroke="#34d399"
                    strokeWidth={3}
                    dot={{ r: 4, fill: "#34d399" }}
                    activeDot={{ r: 6 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="empty-state">
              Run calculations in <strong>Dual Scorer</strong> to stream live trajectory points here.
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

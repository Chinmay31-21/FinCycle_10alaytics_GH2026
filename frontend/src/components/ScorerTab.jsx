import React, { useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  BookmarkPlus,
  CheckCircle2,
  Cpu,
  Eye,
  Leaf,
  Play,
  ShieldAlert,
  ShieldCheck,
  TrendingUp,
  Wallet,
} from "lucide-react";
import RadialGauge from "./RadialGauge";

function pathwayStyle(riskTier = "") {
  if (riskTier.startsWith("Low Risk")) {
    return {
      background: "rgba(16, 185, 129, 0.14)",
      color: "#6ee7b7",
      border: "1px solid rgba(16, 185, 129, 0.45)",
      boxShadow: "0 0 22px rgba(16, 185, 129, 0.16)",
    };
  }
  if (riskTier.startsWith("Moderate Risk")) {
    return {
      background: "rgba(249, 115, 22, 0.15)",
      color: "#fdba74",
      border: "1px solid rgba(249, 115, 22, 0.48)",
      boxShadow: "0 0 22px rgba(249, 115, 22, 0.18)",
    };
  }
  return {
    background: "rgba(239, 68, 68, 0.16)",
    color: "#fca5a5",
    border: "1px solid rgba(239, 68, 68, 0.5)",
    boxShadow: "0 0 22px rgba(239, 68, 68, 0.18)",
  };
}

function getBoundHint(boundsObj, field) {
  const b = boundsObj?.[field];
  if (!b) return "";
  return `Range ${Math.round(b.min).toLocaleString()}–${Math.round(b.max).toLocaleString()} (med ${Math.round(b.median).toLocaleString()})`;
}

export default function ScorerTab({
  presets,
  merchantSectors,
  merchantSector,
  activePreset,
  creditOptions,
  sdg12Options,
  creditBounds,
  sdg12Bounds,
  creditForm,
  consumptionForm,
  profileLabel,
  saveHistory,
  scoring,
  scoreResult,
  sessionCalculations,
  savedNotice,
  onSelectPreset,
  onSelectSector,
  onCreditChange,
  onConsumptionChange,
  onProfileLabelChange,
  onSaveHistoryChange,
  onRunScore,
}) {
  const [inputPanel, setInputPanel] = useState("credit");

  const maxShap = scoreResult?.shap_drivers?.length
    ? Math.max(...scoreResult.shap_drivers.map((d) => Math.abs(d.shap_impact)), 0.01)
    : 1;

  const maxWaste = scoreResult?.category_waste_breakdown?.length
    ? Math.max(...scoreResult.category_waste_breakdown.map((c) => c.estimated_monthly_waste), 1)
    : 1;

  // Real-time Monthly Cash-Flow Allocation Breakdown computed on every calculation
  const allocationData = useMemo(() => {
    if (!scoreResult) return [];
    const fixed = Number(consumptionForm.Rent || 0) + Number(consumptionForm.Loan_Repayment || 0) + Number(consumptionForm.Insurance || 0);
    const variable =
      Number(consumptionForm.Groceries || 0) +
      Number(consumptionForm.Transport || 0) +
      Number(consumptionForm.Utilities || 0) +
      Number(consumptionForm.Eating_Out || 0) +
      Number(consumptionForm.Entertainment || 0) +
      Number(consumptionForm.Healthcare || 0) +
      Number(consumptionForm.Education || 0) +
      Number(consumptionForm.Miscellaneous || 0);
    const waste = Math.min(variable, Number(scoreResult.predicted_monthly_waste_savings || 0));
    const essentialVar = Math.max(0, variable - waste);
    const income = Number(consumptionForm.Income || 0);
    const surplus = Math.max(0, income - fixed - variable);

    return [
      { name: "Essential Ops", value: Math.round(essentialVar), color: "#3b82f6" },
      { name: "Fixed Debt/Rent", value: Math.round(fixed), color: "#f97316" },
      { name: "Recoverable Waste", value: Math.round(waste), color: "#ef4444" },
      { name: "Monthly Surplus", value: Math.round(surplus), color: "#10b981" },
    ].filter((d) => d.value > 0);
  }, [consumptionForm, scoreResult]);

  return (
    <section className="stack-lg">
      {/* Preset Archetype Bar */}
      <div className="card card-glow-orange">
        <div className="card-header-row">
          <div>
            <h2>Merchant Archetype Presets &amp; Live Dual-Scoring</h2>
            <p className="muted-sub">
              Load a verified merchant profile or adjust inputs below — every calculation streams into real-time charts.
            </p>
          </div>
          {scoreResult?.model_families && (
            <span className="pill pill-ok">
              <Cpu size={14} />
              {scoreResult.model_families.credit} ({scoreResult.model_families.credit_calibration}) +{" "}
              {scoreResult.model_families.sdg12}
            </span>
          )}
        </div>

        <div className="preset-grid">
          {Object.entries(presets || {}).map(([key, p]) => {
            const isActive = activePreset === key;
            return (
              <button
                key={key}
                type="button"
                className={`preset-card ${isActive ? "active" : ""}`}
                onClick={() => onSelectPreset(key)}
              >
                <div className="preset-card-top">
                  <strong>{p.label}</strong>
                  {isActive && <span className="pill pill-primary">Active</span>}
                </div>
                <span className="preset-summary">{p.description || p.summary}</span>
              </button>
            );
          })}
        </div>

        {/* Sector Lens Selector (addresses perishable vs non-perishable & service merchants) */}
        <div className="sector-bar">
          <span className="sector-bar-label">
            Merchant Sector Lens:
          </span>
          <div className="preset-pills">
            {(merchantSectors && merchantSectors.length > 0
              ? merchantSectors
              : [
                  { key: "auto", label: "Balanced / General Merchant" },
                  { key: "perishable_food", label: "Perishable Food & Fresh Grocer" },
                  { key: "non_perishable_retail", label: "General Retail & Non-Perishable" },
                  { key: "transport_service", label: "Transport, Artisan & Service" },
                ]
            ).map((s) => (
              <button
                key={s.key}
                type="button"
                className={`pill-btn ${merchantSector === s.key ? "active" : ""}`}
                onClick={() => onSelectSector && onSelectSector(s.key)}
                title={s.inference_basis || s.label}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Split: Left Inputs | Right Gauges & Real-Time Charts */}
      <div className="scorer-layout">
        {/* Left Column: Inputs */}
        <div className="card input-column">
          <div className="segmented-tabs">
            <button
              type="button"
              className={`seg-btn ${inputPanel === "credit" ? "active" : ""}`}
              onClick={() => setInputPanel("credit")}
            >
              Credit &amp; Liquidity (Model A)
            </button>
            <button
              type="button"
              className={`seg-btn ${inputPanel === "consumption" ? "active" : ""}`}
              onClick={() => setInputPanel("consumption")}
            >
              Spending &amp; SDG 12 (Model B)
            </button>
          </div>

          <div className="note-box" style={{ marginTop: 10, padding: "8px 11px", fontSize: "0.75rem" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
              <span>
                <strong>Dual-Scale Inputs:</strong> Model A uses Credit Income; Model B uses Monthly Spend Base.
              </span>
              <button
                type="button"
                className="btn-mini-primary"
                onClick={() => onConsumptionChange("Income", creditForm.Monthly_Income ?? 6000)}
                title="Copy Credit Monthly Income into Spending Outflow Base"
              >
                Sync Base Income
              </button>
            </div>
          </div>

          {inputPanel === "credit" ? (
            <div className="form-grid" style={{ marginTop: 14 }}>
              <label className="field">
                <span>Monthly Income</span>
                <input
                  type="number"
                  value={creditForm.Monthly_Income ?? ""}
                  onChange={(e) => onCreditChange("Monthly_Income", e.target.value)}
                />
                <small>{getBoundHint(creditBounds, "Monthly_Income")}</small>
              </label>

              <label className="field">
                <span>Credit Score (300–850)</span>
                <input
                  type="number"
                  min="300"
                  max="850"
                  value={creditForm.Credit_Score ?? ""}
                  onChange={(e) => onCreditChange("Credit_Score", e.target.value)}
                />
                <small>{getBoundHint(creditBounds, "Credit_Score")}</small>
              </label>

              <label className="field">
                <span>Debt-to-Income Ratio (%)</span>
                <input
                  type="number"
                  step="0.5"
                  value={creditForm.Debt_To_Income_Ratio ?? ""}
                  onChange={(e) => onCreditChange("Debt_To_Income_Ratio", e.target.value)}
                />
                <small>{getBoundHint(creditBounds, "Debt_To_Income_Ratio")}</small>
              </label>

              <label className="field">
                <span>Late Payments (Last 2 Yrs)</span>
                <input
                  type="number"
                  min="0"
                  max="15"
                  value={creditForm.Late_Payments_Last_2_Years ?? 0}
                  onChange={(e) => onCreditChange("Late_Payments_Last_2_Years", e.target.value)}
                />
              </label>

              <label className="field">
                <span>Requested Loan Amount</span>
                <input
                  type="number"
                  value={creditForm.Loan_Amount ?? ""}
                  onChange={(e) => onCreditChange("Loan_Amount", e.target.value)}
                />
              </label>

              <label className="field">
                <span>Loan Term (Months)</span>
                <input
                  type="number"
                  min="6"
                  max="120"
                  value={creditForm.Loan_Term_Months ?? 36}
                  onChange={(e) => onCreditChange("Loan_Term_Months", e.target.value)}
                />
              </label>

              <label className="field">
                <span>Savings Balance</span>
                <input
                  type="number"
                  value={creditForm.Savings_Balance ?? ""}
                  onChange={(e) => onCreditChange("Savings_Balance", e.target.value)}
                />
              </label>

              <label className="field">
                <span>Checking Balance</span>
                <input
                  type="number"
                  value={creditForm.Checking_Balance ?? ""}
                  onChange={(e) => onCreditChange("Checking_Balance", e.target.value)}
                />
              </label>

              <label className="field">
                <span>Employment Status</span>
                <select
                  value={creditForm.Employment_Status ?? "Self-Employed"}
                  onChange={(e) => onCreditChange("Employment_Status", e.target.value, false)}
                >
                  {(creditOptions.Employment_Status || ["Self-Employed", "Business Owner", "Salaried"]).map((o) => (
                    <option key={o} value={o}>{o}</option>
                  ))}
                </select>
              </label>

              <label className="field">
                <span>Loan Purpose</span>
                <select
                  value={creditForm.Loan_Purpose ?? "Business"}
                  onChange={(e) => onCreditChange("Loan_Purpose", e.target.value, false)}
                >
                  {(creditOptions.Loan_Purpose || ["Business", "Working Capital", "Debt Consolidation", "Personal"]).map((o) => (
                    <option key={o} value={o}>{o}</option>
                  ))}
                </select>
              </label>

              <label className="field">
                <span>Previous Loan Status</span>
                <select
                  value={creditForm.Previous_Loan_Status ?? "Paid Off"}
                  onChange={(e) => onCreditChange("Previous_Loan_Status", e.target.value, false)}
                >
                  {(creditOptions.Previous_Loan_Status || ["Paid Off", "Active", "Defaulted", "No Previous Loan"]).map((o) => (
                    <option key={o} value={o}>{o}</option>
                  ))}
                </select>
              </label>

              <label className="field">
                <span>Collateral / Co-Applicant</span>
                <div className="inline-select-pair">
                  <select
                    aria-label="Collateral"
                    value={creditForm.Collateral ?? "No"}
                    onChange={(e) => onCreditChange("Collateral", e.target.value, false)}
                  >
                    {(creditOptions.Collateral || ["No", "Yes"]).map((o) => (
                      <option key={o} value={o}>Coll: {o}</option>
                    ))}
                  </select>
                  <select
                    aria-label="Co-Applicant"
                    value={creditForm.Co_Applicant ?? "No"}
                    onChange={(e) => onCreditChange("Co_Applicant", e.target.value, false)}
                  >
                    {(creditOptions.Co_Applicant || ["No", "Yes"]).map((o) => (
                      <option key={o} value={o}>Co-App: {o}</option>
                    ))}
                  </select>
                </div>
              </label>
            </div>
          ) : (
            <div className="form-grid" style={{ marginTop: 14 }}>
              <label className="field">
                <span>Monthly Outflow Base (Income)</span>
                <input
                  type="number"
                  value={consumptionForm.Income ?? ""}
                  onChange={(e) => onConsumptionChange("Income", e.target.value)}
                />
                <small>{getBoundHint(sdg12Bounds, "Income")}</small>
              </label>

              <label className="field">
                <span>City Tier</span>
                <select
                  value={consumptionForm.City_Tier ?? "Tier_2"}
                  onChange={(e) => onConsumptionChange("City_Tier", e.target.value, false)}
                >
                  {(sdg12Options.City_Tier || ["Tier_1", "Tier_2", "Tier_3"]).map((o) => (
                    <option key={o} value={o}>{o}</option>
                  ))}
                </select>
              </label>

              <label className="field">
                <span>Occupation</span>
                <select
                  value={consumptionForm.Occupation ?? "Self_Employed"}
                  onChange={(e) => onConsumptionChange("Occupation", e.target.value, false)}
                >
                  {(sdg12Options.Occupation || ["Self_Employed", "Salaried", "Student", "Retired"]).map((o) => (
                    <option key={o} value={o}>{o}</option>
                  ))}
                </select>
              </label>

              <label className="field">
                <span>Age / Dependents</span>
                <div className="inline-select-pair">
                  <input
                    type="number"
                    min="18"
                    max="90"
                    placeholder="Age"
                    value={consumptionForm.Age ?? 32}
                    onChange={(e) => onConsumptionChange("Age", e.target.value)}
                  />
                  <input
                    type="number"
                    min="0"
                    max="10"
                    placeholder="Deps"
                    value={consumptionForm.Dependents ?? 2}
                    onChange={(e) => onConsumptionChange("Dependents", e.target.value)}
                  />
                </div>
              </label>

              {[
                ["Rent", "Rent"],
                ["Loan_Repayment", "Loan Repayment"],
                ["Groceries", "Groceries & Perishables"],
                ["Transport", "Transport & Logistics"],
                ["Utilities", "Utilities & Energy"],
                ["Eating_Out", "Eating Out"],
                ["Entertainment", "Entertainment"],
                ["Insurance", "Insurance"],
                ["Healthcare", "Healthcare"],
                ["Education", "Education"],
                ["Miscellaneous", "Miscellaneous"],
              ].map(([key, label]) => (
                <label className="field" key={key}>
                  <span>{label}</span>
                  <input
                    type="number"
                    value={consumptionForm[key] ?? ""}
                    onChange={(e) => onConsumptionChange(key, e.target.value)}
                  />
                </label>
              ))}
            </div>
          )}

          {/* Save to SQLite + Run Bar */}
          <div className="scorer-submit-box">
            <label className="field">
              <span>Assessment Label (for SQLite History)</span>
              <input
                type="text"
                placeholder="e.g., Lagos Corner Grocer — Q2 Review"
                value={profileLabel}
                onChange={(e) => onProfileLabelChange(e.target.value)}
              />
            </label>

            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={saveHistory}
                onChange={(e) => onSaveHistoryChange(e.target.checked)}
              />
              <span>Auto-save calculation to SQLite (`fincycle.db`)</span>
            </label>

            <div className="submit-btn-row">
              <button
                type="button"
                className="btn-primary"
                style={{ flex: 1 }}
                disabled={scoring}
                onClick={() => onRunScore(saveHistory)}
              >
                <Play size={15} /> {scoring ? "Calculating..." : "Calculate Dual Score"}
              </button>
              <button
                type="button"
                className="btn-secondary"
                disabled={scoring}
                onClick={() => onRunScore(true)}
                title="Score and save snapshot to SQLite"
              >
                <BookmarkPlus size={15} /> Save Snapshot
              </button>
            </div>

            {savedNotice && (
              <div className="save-toast">
                <CheckCircle2 size={15} /> {savedNotice}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Dual Gauges, Real-Time Calculation Charts, SHAP, SDG12 */}
        <div className="stack-md">
          {scoreResult ? (
            <>
              <div className="pathway-banner" style={pathwayStyle(scoreResult.risk_tier)}>
                <div className="pathway-main">
                  <ShieldAlert size={18} />
                  <div>
                    <div className="pathway-tier">{scoreResult.risk_tier}</div>
                    <div className="pathway-desc">{scoreResult.recommended_pathway}</div>
                  </div>
                </div>
                <span className="pill pill-sim">
                  {scoreResult.model_families?.credit_calibration || "Isotonic"} Calibrated
                </span>
              </div>

              <div className="grid-2">
                <RadialGauge
                  value={scoreResult.formal_credit_readiness_pct}
                  max={100}
                  unit="%"
                  label="Formal Credit Readiness"
                  sublabel={`Model A: ${scoreResult.model_families?.credit} + ${scoreResult.model_families?.credit_calibration}`}
                  color="#3b82f6"
                  glow="rgba(59, 130, 246, 0.55)"
                />
                <RadialGauge
                  value={scoreResult.sdg12_efficiency_score}
                  max={100}
                  unit="score"
                  label="SDG 12 Resource Efficiency"
                  sublabel={`Waste-to-income: ${scoreResult.waste_pct_of_income}% · Model B: ${scoreResult.model_families?.sdg12}`}
                  color="#10b981"
                  glow="rgba(16, 185, 129, 0.55)"
                />
              </div>

              <div className="grid-4">
                <div className="mini-stat">
                  <span className="mini-label"><Leaf size={13} color="#34d399" /> Monthly Waste</span>
                  <strong style={{ color: "#f87171" }}>{scoreResult.predicted_monthly_waste_savings.toLocaleString()}</strong>
                  <small>Recoverable / mo</small>
                </div>
                <div className="mini-stat">
                  <span className="mini-label"><TrendingUp size={13} color="#fb923c" /> Annual Savings</span>
                  <strong style={{ color: "#fb923c" }}>{scoreResult.predicted_annual_waste_savings.toLocaleString()}</strong>
                  <small>12-month potential</small>
                </div>
                <div className="mini-stat">
                  <span className="mini-label"><Wallet size={13} color="#38bdf8" /> Emergency Runway</span>
                  <strong style={{ color: "#38bdf8" }}>{scoreResult.emergency_runway_months} mos</strong>
                  <small>Liquid cash buffer</small>
                </div>
                <div className="mini-stat">
                  <span className="mini-label">Expense / Income</span>
                  <strong>{scoreResult.expense_to_income_pct}%</strong>
                  <small>Outflow pressure</small>
                </div>
              </div>

              {scoreResult.action_plan && scoreResult.action_plan.length > 0 && (
                <div className="card card-glow-orange">
                  <div className="card-header-row" style={{ marginBottom: 10 }}>
                    <div>
                      <h3>Plain-Language Merchant Action Plan</h3>
                      <p className="muted-sub">
                        Concrete next steps translated directly from your SHAP drivers, waste mix, and cash buffer.
                      </p>
                    </div>
                  </div>
                  <div className="grid-3">
                    {scoreResult.action_plan.map((item, idx) => {
                      const pillClass =
                        item.tone === "green"
                          ? "pill-ok"
                          : item.tone === "blue"
                          ? "pill-blue"
                          : item.tone === "red"
                          ? "pill-health-err"
                          : "pill-primary";
                      return (
                        <div className="sub-panel" key={idx} style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                          <span className={`pill ${pillClass}`} style={{ alignSelf: "flex-start" }}>
                            {item.tag}
                          </span>
                          <strong style={{ fontSize: "0.88rem", color: "#fff" }}>{item.title}</strong>
                          <span className="muted-sub" style={{ fontSize: "0.79rem", lineHeight: 1.45 }}>
                            {item.detail}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* REAL-TIME USER CALCULATION CHARTS */}
              <div className="grid-2">
                <div className="card card-glow-blue">
                  <h3>Live Cash-Flow &amp; Waste Split</h3>
                  <p className="muted-sub" style={{ marginBottom: 8 }}>
                    Real-time monthly cash split from this calculation.
                  </p>
                  <div className="chart-wrap" style={{ height: 225 }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={allocationData}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          innerRadius={52}
                          outerRadius={82}
                          paddingAngle={3}
                        >
                          {allocationData.map((entry) => (
                            <Cell key={entry.name} fill={entry.color} stroke="rgba(5,7,11,0.8)" strokeWidth={2} />
                          ))}
                        </Pie>
                        <Tooltip
                          contentStyle={{
                            background: "#090d16",
                            border: "1px solid rgba(59,130,246,0.45)",
                            borderRadius: 10,
                            color: "#fff",
                            fontSize: 12,
                          }}
                        />
                        <Legend wrapperStyle={{ fontSize: 11 }} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="card card-glow-green">
                  <h3>Real-Time Session Calculation Stream</h3>
                  <p className="muted-sub" style={{ marginBottom: 8 }}>
                    Live score changes across calculations you run in this session ({sessionCalculations.length} runs).
                  </p>
                  <div className="chart-wrap" style={{ height: 225 }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={sessionCalculations} margin={{ top: 8, right: 10, left: -18, bottom: 0 }}>
                        <defs>
                          <linearGradient id="gradCreditBlue" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.45} />
                            <stop offset="95%" stopColor="#3b82f6" stopOpacity={0.02} />
                          </linearGradient>
                          <linearGradient id="gradSdgGreen" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#10b981" stopOpacity={0.45} />
                            <stop offset="95%" stopColor="#10b981" stopOpacity={0.02} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid stroke="rgba(255,255,255,0.08)" strokeDasharray="3 3" />
                        <XAxis dataKey="step" stroke="#94a3b8" fontSize={11} />
                        <YAxis domain={[0, 100]} stroke="#94a3b8" fontSize={11} />
                        <Tooltip
                          contentStyle={{
                            background: "#090d16",
                            border: "1px solid rgba(249,115,22,0.45)",
                            borderRadius: 10,
                            color: "#fff",
                            fontSize: 12,
                          }}
                        />
                        <Legend wrapperStyle={{ fontSize: 11 }} />
                        <Area
                          type="monotone"
                          dataKey="credit_readiness"
                          name="Credit %"
                          stroke="#38bdf8"
                          fill="url(#gradCreditBlue)"
                          strokeWidth={2.5}
                        />
                        <Area
                          type="monotone"
                          dataKey="sdg12_score"
                          name="SDG 12"
                          stroke="#34d399"
                          fill="url(#gradSdgGreen)"
                          strokeWidth={2.5}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>

              <div className="card">
                <div className="card-header-row" style={{ marginBottom: 10 }}>
                  <div>
                    <h3>TreeSHAP Feature Attribution (Credit Log-Odds)</h3>
                    <p className="muted-sub">
                      Exact fold-averaged C++ TreeSHAP contributions explaining this calculation.
                    </p>
                  </div>
                  <div className="legend-inline">
                    <span><i className="dot" style={{ background: "#10b981" }} /> Boosts Credit</span>
                    <span><i className="dot" style={{ background: "#ef4444" }} /> Risk Stress</span>
                  </div>
                </div>

                <div className="shap-list">
                  {scoreResult.shap_drivers.map((d) => {
                    const widthPct = Math.min(100, (Math.abs(d.shap_impact) / maxShap) * 100);
                    const pos = d.direction === "positive";
                    return (
                      <div className="shap-row" key={d.feature}>
                        <div className="shap-label" title={`${d.feature} = ${d.value}`}>
                          <span>{d.label}</span>
                          <span className="shap-val-pill">{d.value}</span>
                        </div>
                        <div className="shap-center-track">
                          <div className="shap-half shap-left">
                            {!pos && (
                              <div
                                className="shap-bar shap-bar-neg"
                                style={{ width: `${widthPct}%` }}
                              />
                            )}
                          </div>
                          <div className="shap-axis" />
                          <div className="shap-half shap-right">
                            {pos && (
                              <div
                                className="shap-bar shap-bar-pos"
                                style={{ width: `${widthPct}%` }}
                              />
                            )}
                          </div>
                        </div>
                        <span className={`shap-num ${pos ? "pos" : "neg"}`}>
                          {pos ? "+" : ""}
                          {d.shap_impact.toFixed(3)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="card">
                <div className="card-header-row" style={{ marginBottom: 10 }}>
                  <div>
                    <h3>SDG 12 Recoverable Waste Breakdown ({scoreResult.merchant_sector_label || "Balanced Merchant"})</h3>
                    <p className="muted-sub">
                      {scoreResult.waste_observability?.inference_basis ||
                        "Prioritized monthly waste reduction targets across consumption categories."}
                    </p>
                  </div>
                  {scoreResult.waste_observability && (
                    <span
                      className={`pill ${
                        scoreResult.waste_observability.anti_gaming_tone === "green"
                          ? "pill-ok"
                          : scoreResult.waste_observability.anti_gaming_tone === "red"
                          ? "pill-health-err"
                          : "pill-primary"
                      }`}
                    >
                      <ShieldCheck size={13} /> {scoreResult.waste_observability.anti_gaming_status}
                    </span>
                  )}
                </div>

                {scoreResult.category_waste_breakdown.map((c) => {
                  const pct = Math.min(100, (c.estimated_monthly_waste / maxWaste) * 100);
                  const displayName = c.display_category || c.category;
                  return (
                    <div key={c.category} style={{ marginBottom: 11 }}>
                      <div className="bar-row" style={{ marginBottom: 3 }}>
                        <span className="bar-label" title={displayName}>{displayName}</span>
                        <div className="bar-track">
                          <div
                            className="bar-fill"
                            style={{
                              width: `${pct}%`,
                              background: "linear-gradient(90deg, #f97316, #10b981)",
                              boxShadow: "0 0 10px rgba(249, 115, 22, 0.35)",
                            }}
                          />
                        </div>
                        <span className="bar-num">
                          {c.estimated_monthly_waste.toLocaleString()} ({c.share_pct}%)
                        </span>
                      </div>
                      {c.operational_meaning && (
                        <div className="muted-sub" style={{ fontSize: "0.73rem", paddingLeft: 2 }}>
                          {c.operational_meaning}
                        </div>
                      )}
                    </div>
                  );
                })}

                {scoreResult.waste_observability && (
                  <div className="note-box" style={{ marginTop: 14 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 6 }}>
                      <Eye size={15} />
                      <strong>How FinCycle Observes Waste from Payment Rails (No Self-Reported Spoilage)</strong>
                    </div>
                    <p style={{ margin: "0 0 8px", fontSize: "0.79rem", lineHeight: 1.5, color: "#cbd5e1" }}>
                      Lenders see payment and settlement logs, not physical shelf spoilage. FinCycle infers{" "}
                      <strong style={{ color: "#fdba74" }}>cash-flow consumption leakage</strong> relative to{" "}
                      20,000 peer profiles — measuring inventory overstock lockup, split-order restock freight,
                      and overhead inefficiency for <strong>both perishable and non-perishable merchants</strong>.
                    </p>
                    <div className="table-wrap" style={{ marginBottom: 8 }}>
                      <table>
                        <thead>
                          <tr>
                            <th>Category Lens</th>
                            <th>Observable Payment-Rail Proxy</th>
                          </tr>
                        </thead>
                        <tbody>
                          {(scoreResult.waste_observability.payment_rail_proxies || []).map((px) => (
                            <tr key={px.category}>
                              <td><strong>{px.category}</strong></td>
                              <td>{px.payment_rail_signal}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <div style={{ fontSize: "0.77rem", color: "#94a3b8", lineHeight: 1.45 }}>
                      <strong style={{ color: "#fff" }}>Anti-Gaming Peer Audit:</strong>{" "}
                      {scoreResult.waste_observability.anti_gaming_detail} (Reported variable spend:{" "}
                      <code>{scoreResult.waste_observability.reported_discretionary_pct}%</code> vs. empirical IQR{" "}
                      <code>
                        {scoreResult.waste_observability.cohort_expected_band_pct[0]}%–
                        {scoreResult.waste_observability.cohort_expected_band_pct[1]}%
                      </code>
                      ).
                    </div>
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="card empty-state">
              Run a calculation on the left to inspect calibrated readiness, live charts, and TreeSHAP attribution.
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

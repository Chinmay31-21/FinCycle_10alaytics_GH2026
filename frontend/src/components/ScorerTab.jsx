import React, { useState } from "react";
import { BookmarkPlus, CheckCircle2, Cpu, Leaf, Play, ShieldAlert, TrendingUp, Wallet } from "lucide-react";
import RadialGauge from "./RadialGauge";

function pathwayStyle(riskTier = "") {
  if (riskTier.startsWith("Low Risk")) {
    return { background: "#ecfdf5", color: "#065f46", border: "1px solid #6ee7b7" };
  }
  if (riskTier.startsWith("Moderate Risk")) {
    return { background: "#fffbeb", color: "#92400e", border: "1px solid #fcd34d" };
  }
  return { background: "#fef2f2", color: "#991b1b", border: "1px solid #fca5a5" };
}

function getBoundHint(boundsObj, field) {
  const b = boundsObj?.[field];
  if (!b) return "";
  return `Range ${Math.round(b.min).toLocaleString()}–${Math.round(b.max).toLocaleString()} (med ${Math.round(b.median).toLocaleString()})`;
}

export default function ScorerTab({
  presets,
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
  savedNotice,
  onSelectPreset,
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

  return (
    <section className="stack-lg">
      {/* Preset Archetype Bar */}
      <div className="card">
        <div className="card-header-row">
          <div>
            <h2>Merchant Archetype Presets &amp; Live Dual-Scoring</h2>
            <p className="muted-sub">
              Load a verified merchant profile or customize any cash-flow, credit, and spending parameter below.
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
                <span className="preset-summary">{p.summary}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Split: Left Inputs | Right Gauges & Explainability */}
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
              <span>Persist run to SQLite (`fincycle.db`)</span>
            </label>

            <div className="submit-btn-row">
              <button
                type="button"
                className="btn-primary"
                style={{ flex: 1 }}
                disabled={scoring}
                onClick={() => onRunScore(saveHistory)}
              >
                <Play size={15} /> {scoring ? "Scoring..." : "Run Dual Score"}
              </button>
              <button
                type="button"
                className="btn-secondary"
                disabled={scoring}
                onClick={() => onRunScore(true)}
                title="Score and immediately save snapshot to SQLite"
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

        {/* Right Column: Dual Gauges, KPIs, SHAP, SDG12 */}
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
                  color="#0284c7"
                />
                <RadialGauge
                  value={scoreResult.sdg12_efficiency_score}
                  max={100}
                  unit="score"
                  label="SDG 12 Resource Efficiency"
                  sublabel={`Waste-to-income: ${scoreResult.waste_pct_of_income}% · Model B: ${scoreResult.model_families?.sdg12}`}
                  color="#0f766e"
                />
              </div>

              <div className="grid-4">
                <div className="mini-stat">
                  <span className="mini-label"><Leaf size={13} /> Monthly Waste</span>
                  <strong>{scoreResult.predicted_monthly_waste_savings.toLocaleString()}</strong>
                  <small>Recoverable / mo</small>
                </div>
                <div className="mini-stat">
                  <span className="mini-label"><TrendingUp size={13} /> Annual Savings</span>
                  <strong>{scoreResult.predicted_annual_waste_savings.toLocaleString()}</strong>
                  <small>12-month potential</small>
                </div>
                <div className="mini-stat">
                  <span className="mini-label"><Wallet size={13} /> Emergency Runway</span>
                  <strong>{scoreResult.emergency_runway_months} mos</strong>
                  <small>Liquid cash buffer</small>
                </div>
                <div className="mini-stat">
                  <span className="mini-label">Expense / Income</span>
                  <strong>{scoreResult.expense_to_income_pct}%</strong>
                  <small>Outflow pressure</small>
                </div>
              </div>

              <div className="card">
                <div className="card-header-row" style={{ marginBottom: 10 }}>
                  <div>
                    <h3>TreeSHAP Feature Attribution (Credit Log-Odds)</h3>
                    <p className="muted-sub">
                      Exact fold-averaged C++ TreeSHAP contributions explaining this decision.
                    </p>
                  </div>
                  <div className="legend-inline">
                    <span><i className="dot" style={{ background: "#059669" }} /> Boosts Credit</span>
                    <span><i className="dot" style={{ background: "#dc2626" }} /> Risk Stress</span>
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
                <h3>SDG 12 Recoverable Waste Breakdown</h3>
                <p className="muted-sub" style={{ marginBottom: 12 }}>
                  Prioritized monthly waste reduction targets across consumption categories.
                </p>
                {scoreResult.category_waste_breakdown.map((c) => {
                  const pct = Math.min(100, (c.estimated_monthly_waste / maxWaste) * 100);
                  return (
                    <div className="bar-row" key={c.category}>
                      <span className="bar-label">{c.category}</span>
                      <div className="bar-track">
                        <div
                          className="bar-fill"
                          style={{
                            width: `${pct}%`,
                            background: "linear-gradient(90deg, #0d9488, #10b981)",
                          }}
                        />
                      </div>
                      <span className="bar-num">
                        {c.estimated_monthly_waste.toLocaleString()} ({c.share_pct}%)
                      </span>
                    </div>
                  );
                })}
              </div>
            </>
          ) : (
            <div className="card empty-state">
              Run a dual score on the left to inspect calibrated readiness, pathway routing, and TreeSHAP attribution.
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

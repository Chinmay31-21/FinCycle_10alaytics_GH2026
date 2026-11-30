import React, { useEffect, useState } from "react";

const API_BASE = import.meta.env.VITE_API_BASE || "";

async function fetchJson(path, options = undefined) {
  const res = await fetch(`${API_BASE}${path}`, options);
  if (!res.ok) {
    const body = await res.text();
    throw new Error(body || `HTTP ${res.status}`);
  }
  return res.json();
}

function pathwayStyle(riskTier = "") {
  if (riskTier.startsWith("Low Risk")) {
    return { background: "#d1fae5", color: "#065f46", border: "1px solid #6ee7b7" };
  }
  if (riskTier.startsWith("Moderate Risk")) {
    return { background: "#fef3c7", color: "#92400e", border: "1px solid #fcd34d" };
  }
  return { background: "#fee2e2", color: "#991b1b", border: "1px solid #fca5a5" };
}

export default function App() {
  const [activeTab, setActiveTab] = useState("macro");
  const [error, setError] = useState("");

  // Macro Explorer state
  const [macroData, setMacroData] = useState({ rows: [], regions: [], income_groups: [], benchmarks: [] });
  const [regionFilter, setRegionFilter] = useState("All");
  const [incomeFilter, setIncomeFilter] = useState("All");

  // Presets & Scorer state
  const [presets, setPresets] = useState({});
  const [activePreset, setActivePreset] = useState("borderline_trader");
  const [creditOptions, setCreditOptions] = useState({});
  const [sdg12Options, setSdg12Options] = useState({});
  const [creditForm, setCreditForm] = useState({});
  const [consumptionForm, setConsumptionForm] = useState({});
  const [scoreResult, setScoreResult] = useState(null);
  const [scoring, setScoring] = useState(false);

  // Simulator & Metrics state
  const [wasteCutPct, setWasteCutPct] = useState(50);
  const [stabilizationPct, setStabilizationPct] = useState(50);
  const [horizonMonths, setHorizonMonths] = useState(6);
  const [simResult, setSimResult] = useState(null);
  const [metricsData, setMetricsData] = useState(null);

  useEffect(() => {
    (async () => {
      try {
        const [presetsResp, metricsResp] = await Promise.all([
          fetchJson("/api/presets"),
          fetchJson("/api/metrics"),
        ]);
        setPresets(presetsResp.presets);
        setCreditOptions(presetsResp.credit_options);
        setSdg12Options(presetsResp.sdg12_options);
        setMetricsData(metricsResp);

        const initial = presetsResp.presets.borderline_trader;
        if (initial) {
          setCreditForm(initial.credit);
          setConsumptionForm(initial.consumption);
          await runScoreAndSim(initial.credit, initial.consumption, 50, 50, 6);
        }
      } catch (err) {
        setError(`Backend connection error: ${err.message}. Ensure FastAPI is running on port 8000.`);
      }
    })();
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const params = new URLSearchParams();
        if (regionFilter !== "All") params.set("region", regionFilter);
        if (incomeFilter !== "All") params.set("income_group", incomeFilter);
        const query = params.toString() ? `?${params.toString()}` : "";
        const data = await fetchJson(`/api/macro${query}`);
        setMacroData(data);
      } catch (err) {
        setError(`Macro fetch error: ${err.message}`);
      }
    })();
  }, [regionFilter, incomeFilter]);

  async function runScoreAndSim(cForm, hForm, cut, stab, months) {
    setScoring(true);
    setError("");
    try {
      const [scored, simulated] = await Promise.all([
        fetchJson("/api/score", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ credit: cForm, consumption: hForm }),
        }),
        fetchJson("/api/simulate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            credit: cForm,
            consumption: hForm,
            waste_cut_pct: cut,
            cashflow_stabilization_pct: stab,
            horizon_months: months,
          }),
        }),
      ]);
      setScoreResult(scored);
      setSimResult(simulated);
    } catch (err) {
      setError(`Scoring failed: ${err.message}`);
    } finally {
      setScoring(false);
    }
  }

  function applyPreset(key) {
    const p = presets[key];
    if (!p) return;
    setActivePreset(key);
    setCreditForm(p.credit);
    setConsumptionForm(p.consumption);
    runScoreAndSim(p.credit, p.consumption, wasteCutPct, stabilizationPct, horizonMonths);
  }

  function updateCreditField(field, val, isNumeric = true) {
    setCreditForm((prev) => ({
      ...prev,
      [field]: isNumeric ? Number(val) : val,
    }));
  }

  function updateConsumptionField(field, val, isNumeric = true) {
    setConsumptionForm((prev) => ({
      ...prev,
      [field]: isNumeric ? Number(val) : val,
    }));
  }

  async function handleSliderChange(nextCut, nextStab, nextMonths) {
    setWasteCutPct(nextCut);
    setStabilizationPct(nextStab);
    setHorizonMonths(nextMonths);
    try {
      const simulated = await fetchJson("/api/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          credit: creditForm,
          consumption: consumptionForm,
          waste_cut_pct: nextCut,
          cashflow_stabilization_pct: nextStab,
          horizon_months: nextMonths,
        }),
      });
      setSimResult(simulated);
    } catch (err) {
      setError(`Simulation failed: ${err.message}`);
    }
  }

  const lmicBench = macroData.benchmarks?.find((b) => b.iso3 === "LMY");
  const maxShap = scoreResult?.shap_drivers?.length
    ? Math.max(...scoreResult.shap_drivers.map((d) => Math.abs(d.shap_impact)), 0.01)
    : 1;

  return (
    <div className="app-shell">
      <header className="header">
        <div>
          <h1>FinCycle</h1>
          <p>Closing the cash-flow, formal credit, and UN SDG 12 waste gap for small merchants</p>
        </div>
        <div className="badge-row">
          <span className="pill pill-dark">10Alytics Global Hackathon 2026</span>
          <span className="pill pill-dark">Finance Track</span>
          <span className="pill pill-dark">UN SDG 12 &amp; SDG 8</span>
          {scoreResult && (
            <span className="pill pill-dark">
              Models: {scoreResult.model_families.credit} + {scoreResult.model_families.sdg12}
            </span>
          )}
        </div>
      </header>

      {error && <div className="error-box">{error}</div>}

      <nav className="nav-tabs">
        <button
          className={`tab-btn ${activeTab === "macro" ? "active" : ""}`}
          onClick={() => setActiveTab("macro")}
        >
          1. Findex 2025 &amp; IMF Explorer
        </button>
        <button
          className={`tab-btn ${activeTab === "scorer" ? "active" : ""}`}
          onClick={() => setActiveTab("scorer")}
        >
          2. Live Dual-Scorer &amp; SHAP
        </button>
        <button
          className={`tab-btn ${activeTab === "simulator" ? "active" : ""}`}
          onClick={() => setActiveTab("simulator")}
        >
          3. SDG 12 Impact Simulator &amp; Model Proof
        </button>
      </nav>

      {/* ===================== VIEW 1: MACRO EXPLORER ===================== */}
      {activeTab === "macro" && (
        <section>
          <div className="grid-4" style={{ marginBottom: 18 }}>
            <div className="stat-card">
              <div className="stat-label">LMIC Formal vs. Any Borrowing</div>
              <div className="stat-value">
                {lmicBench ? `${lmicBench.borrowed_formal_pct}% vs ${lmicBench.borrowed_any_pct}%` : "24% vs 59%"}
              </div>
              <div className="stat-sub">Global Findex 2025 (2024 survey)</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Digital Payment Trail (LMIC)</div>
              <div className="stat-value">{lmicBench ? `${lmicBench.digital_payment_pct}%` : "62%"}</div>
              <div className="stat-sub">82% of account owners transact digitally</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Emergency Resilience (LMIC)</div>
              <div className="stat-value">{lmicBench ? `${lmicBench.emergency_resilience_pct}%` : "56%"}</div>
              <div className="stat-sub">~51% can cover 2+ months of expenses</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Mobile Phone Reach (LMIC)</div>
              <div className="stat-value">{lmicBench ? `${lmicBench.owns_mobile_phone_pct}%` : "84%"}</div>
              <div className="stat-sub">86% worldwide; 60% use phone passwords</div>
            </div>
          </div>

          <div className="card" style={{ marginBottom: 18 }}>
            <div className="controls-bar">
              <div>
                <strong>Filter Global Findex 2025 &amp; IMF Context</strong>
              </div>
              <select value={regionFilter} onChange={(e) => setRegionFilter(e.target.value)}>
                <option value="All">All Regions</option>
                {macroData.regions.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
              <select value={incomeFilter} onChange={(e) => setIncomeFilter(e.target.value)}>
                <option value="All">All Income Groups</option>
                {macroData.income_groups.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
              <span className="pill pill-ok">{macroData.count} economies shown</span>
            </div>

            <div className="grid-2" style={{ marginBottom: 16 }}>
              <div>
                <h3>Formal Credit vs. Informal Credit Gap (% Adults, 2024)</h3>
                {macroData.rows.slice(0, 10).map((row) => (
                  <div className="bar-row" key={row.iso3}>
                    <span>{row.economy}</span>
                    <div className="bar-track" title={`Formal: ${row.borrowed_formal_pct}% | Any: ${row.borrowed_any_pct}%`}>
                      <div
                        className="bar-fill"
                        style={{
                          width: `${Math.min(100, row.borrowed_any_pct)}%`,
                          background: "#cbd5e1",
                          position: "absolute",
                          inset: 0,
                        }}
                      />
                      <div
                        className="bar-fill"
                        style={{
                          width: `${Math.min(100, row.borrowed_formal_pct)}%`,
                          background: "#0f766e",
                          position: "relative",
                        }}
                      />
                    </div>
                    <span>
                      {row.borrowed_formal_pct}% / {row.borrowed_any_pct}%
                    </span>
                  </div>
                ))}
              </div>
              <div>
                <h3>Digital Payments &amp; Cash-Flow Readiness Index</h3>
                {macroData.rows.slice(0, 10).map((row) => (
                  <div className="bar-row" key={row.iso3}>
                    <span>{row.economy}</span>
                    <div className="bar-track">
                      <div
                        className="bar-fill"
                        style={{
                          width: `${Math.min(100, row.digital_payment_pct)}%`,
                          background: "#0284c7",
                        }}
                      />
                    </div>
                    <span>{row.digital_payment_pct}% dig.</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Economy</th>
                    <th>Region</th>
                    <th>Account %</th>
                    <th>Digital Pay %</th>
                    <th>Formal Borrow %</th>
                    <th>Any Borrow %</th>
                    <th>Informal Gap</th>
                    <th>Mobile %</th>
                    <th>CPI Infl. %</th>
                    <th>Lending %</th>
                  </tr>
                </thead>
                <tbody>
                  {macroData.rows.map((r) => (
                    <tr key={r.iso3}>
                      <td><strong>{r.economy}</strong></td>
                      <td>{r.region}</td>
                      <td>{r.has_account_pct}%</td>
                      <td>{r.digital_payment_pct}%</td>
                      <td><strong>{r.borrowed_formal_pct}%</strong></td>
                      <td>{r.borrowed_any_pct}%</td>
                      <td>{r.informal_credit_gap_pct} pts</td>
                      <td>{r.owns_mobile_phone_pct}%</td>
                      <td>{r.inflation_cpi_pct}%</td>
                      <td>{r.lending_rate_pct}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="note-box" style={{ marginTop: 12 }}>
              <strong>Layer Separation (Slide 4):</strong> Macro figures come from <em>The Global Findex Database 2025</em> (2024 survey wave, World Bank) + IMF/WDI CPI &amp; lending rates. They set country baselines and remain strictly separate from the transaction-level Kaggle ML models.
            </div>
          </div>
        </section>
      )}

      {/* ===================== VIEW 2: LIVE DUAL-SCORER & SHAP ===================== */}
      {activeTab === "scorer" && (
        <section>
          <div className="card" style={{ marginBottom: 18 }}>
            <div className="controls-bar" style={{ justifyContent: "space-between" }}>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
                <strong>Sample Profiles:</strong>
                {Object.entries(presets).map(([key, p]) => (
                  <button
                    key={key}
                    className={`btn-preset ${activePreset === key ? "active" : ""}`}
                    onClick={() => applyPreset(key)}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
              <button
                className="btn-primary"
                disabled={scoring}
                onClick={() => runScoreAndSim(creditForm, consumptionForm, wasteCutPct, stabilizationPct, horizonMonths)}
              >
                {scoring ? "Scoring..." : "Run FinCycle Dual Score"}
              </button>
            </div>
            {presets[activePreset] && (
              <div className="stat-sub">{presets[activePreset].description}</div>
            )}
          </div>

          {scoreResult && (
            <>
              <div className="grid-4" style={{ marginBottom: 14 }}>
                <div className="stat-card">
                  <div className="stat-label">Formal Credit Readiness</div>
                  <div className="stat-value">{scoreResult.formal_credit_readiness_pct}%</div>
                  <div className="stat-sub">{scoreResult.risk_tier}</div>
                </div>
                <div className="stat-card">
                  <div className="stat-label">SDG 12 Waste Efficiency</div>
                  <div className="stat-value">{scoreResult.sdg12_efficiency_score} / 100</div>
                  <div className="stat-sub">{scoreResult.waste_pct_of_income}% of income recoverable</div>
                </div>
                <div className="stat-card">
                  <div className="stat-label">Recoverable Monthly Waste</div>
                  <div className="stat-value">{scoreResult.predicted_monthly_waste_savings.toLocaleString()}</div>
                  <div className="stat-sub">
                    Annual: {scoreResult.predicted_annual_waste_savings.toLocaleString()}
                  </div>
                </div>
                <div className="stat-card">
                  <div className="stat-label">Emergency Cash Runway</div>
                  <div className="stat-value">{scoreResult.emergency_runway_months} mos</div>
                  <div className="stat-sub">Expense ratio: {scoreResult.expense_to_income_pct}%</div>
                </div>
              </div>

              <div className="pathway-banner" style={pathwayStyle(scoreResult.risk_tier)}>
                <span>Recommended Pathway: {scoreResult.recommended_pathway}</span>
                <span>Champion Models: {scoreResult.model_families.credit} (A) &amp; {scoreResult.model_families.sdg12} (B)</span>
              </div>
            </>
          )}

          <div className="grid-2" style={{ marginBottom: 18 }}>
            <div className="card">
              <h3>Merchant Credit &amp; Cash-Flow Profile (Model A)</h3>
              <div className="form-grid">
                <label className="field">
                  Monthly Income
                  <input
                    type="number"
                    value={creditForm.Monthly_Income ?? ""}
                    onChange={(e) => updateCreditField("Monthly_Income", e.target.value)}
                  />
                </label>
                <label className="field">
                  Credit Score (300–850)
                  <input
                    type="number"
                    min="300"
                    max="850"
                    value={creditForm.Credit_Score ?? ""}
                    onChange={(e) => updateCreditField("Credit_Score", e.target.value)}
                  />
                </label>
                <label className="field">
                  Debt-to-Income Ratio (%)
                  <input
                    type="number"
                    step="0.5"
                    value={creditForm.Debt_To_Income_Ratio ?? ""}
                    onChange={(e) => updateCreditField("Debt_To_Income_Ratio", e.target.value)}
                  />
                </label>
                <label className="field">
                  Late Payments (Last 2 Yrs)
                  <input
                    type="number"
                    min="0"
                    max="15"
                    value={creditForm.Late_Payments_Last_2_Years ?? 0}
                    onChange={(e) => updateCreditField("Late_Payments_Last_2_Years", e.target.value)}
                  />
                </label>
                <label className="field">
                  Requested Loan Amount
                  <input
                    type="number"
                    value={creditForm.Loan_Amount ?? ""}
                    onChange={(e) => updateCreditField("Loan_Amount", e.target.value)}
                  />
                </label>
                <label className="field">
                  Savings Balance
                  <input
                    type="number"
                    value={creditForm.Savings_Balance ?? ""}
                    onChange={(e) => updateCreditField("Savings_Balance", e.target.value)}
                  />
                </label>
                <label className="field">
                  Checking Balance
                  <input
                    type="number"
                    value={creditForm.Checking_Balance ?? ""}
                    onChange={(e) => updateCreditField("Checking_Balance", e.target.value)}
                  />
                </label>
                <label className="field">
                  Employment Status
                  <select
                    value={creditForm.Employment_Status ?? "Self-Employed"}
                    onChange={(e) => updateCreditField("Employment_Status", e.target.value, false)}
                  >
                    {(creditOptions.Employment_Status || ["Self-Employed", "Business Owner", "Salaried"]).map((o) => (
                      <option key={o} value={o}>{o}</option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  Previous Loan Status
                  <select
                    value={creditForm.Previous_Loan_Status ?? "Paid Off"}
                    onChange={(e) => updateCreditField("Previous_Loan_Status", e.target.value, false)}
                  >
                    {(creditOptions.Previous_Loan_Status || ["Paid Off", "Active", "Defaulted", "No Previous Loan"]).map((o) => (
                      <option key={o} value={o}>{o}</option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  Collateral Available
                  <select
                    value={creditForm.Collateral ?? "No"}
                    onChange={(e) => updateCreditField("Collateral", e.target.value, false)}
                  >
                    {(creditOptions.Collateral || ["No", "Yes"]).map((o) => (
                      <option key={o} value={o}>{o}</option>
                    ))}
                  </select>
                </label>
              </div>
            </div>

            <div className="card">
              <h3>Consumption &amp; Ordering Profile (Model B — SDG 12)</h3>
              <div className="form-grid">
                <label className="field">
                  Monthly Income / Outflow Base
                  <input
                    type="number"
                    value={consumptionForm.Income ?? ""}
                    onChange={(e) => updateConsumptionField("Income", e.target.value)}
                  />
                </label>
                <label className="field">
                  City Tier
                  <select
                    value={consumptionForm.City_Tier ?? "Tier_2"}
                    onChange={(e) => updateConsumptionField("City_Tier", e.target.value, false)}
                  >
                    {(sdg12Options.City_Tier || ["Tier_1", "Tier_2", "Tier_3"]).map((o) => (
                      <option key={o} value={o}>{o}</option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  Rent
                  <input
                    type="number"
                    value={consumptionForm.Rent ?? ""}
                    onChange={(e) => updateConsumptionField("Rent", e.target.value)}
                  />
                </label>
                <label className="field">
                  Loan Repayment
                  <input
                    type="number"
                    value={consumptionForm.Loan_Repayment ?? ""}
                    onChange={(e) => updateConsumptionField("Loan_Repayment", e.target.value)}
                  />
                </label>
                <label className="field">
                  Groceries &amp; Perishables
                  <input
                    type="number"
                    value={consumptionForm.Groceries ?? ""}
                    onChange={(e) => updateConsumptionField("Groceries", e.target.value)}
                  />
                </label>
                <label className="field">
                  Transport &amp; Logistics
                  <input
                    type="number"
                    value={consumptionForm.Transport ?? ""}
                    onChange={(e) => updateConsumptionField("Transport", e.target.value)}
                  />
                </label>
                <label className="field">
                  Utilities &amp; Energy
                  <input
                    type="number"
                    value={consumptionForm.Utilities ?? ""}
                    onChange={(e) => updateConsumptionField("Utilities", e.target.value)}
                  />
                </label>
                <label className="field">
                  Eating Out
                  <input
                    type="number"
                    value={consumptionForm.Eating_Out ?? ""}
                    onChange={(e) => updateConsumptionField("Eating_Out", e.target.value)}
                  />
                </label>
                <label className="field">
                  Entertainment
                  <input
                    type="number"
                    value={consumptionForm.Entertainment ?? ""}
                    onChange={(e) => updateConsumptionField("Entertainment", e.target.value)}
                  />
                </label>
                <label className="field">
                  Miscellaneous
                  <input
                    type="number"
                    value={consumptionForm.Miscellaneous ?? ""}
                    onChange={(e) => updateConsumptionField("Miscellaneous", e.target.value)}
                  />
                </label>
              </div>
            </div>
          </div>

          {scoreResult && (
            <div className="grid-2">
              <div className="card">
                <h3>Explainable AI: Top SHAP Drivers (Credit Score Log-Odds)</h3>
                <p className="stat-sub" style={{ marginBottom: 12 }}>
                  Positive bars increase formal credit readiness; negative bars highlight stress drivers.
                </p>
                {scoreResult.shap_drivers.map((d) => {
                  const pct = Math.min(100, (Math.abs(d.shap_impact) / maxShap) * 100);
                  const pos = d.direction === "positive";
                  return (
                    <div className="bar-row" key={d.feature}>
                      <span title={`${d.feature} = ${d.value}`}>
                        {d.label} <strong>({d.value})</strong>
                      </span>
                      <div className="bar-track">
                        <div
                          className="bar-fill"
                          style={{
                            width: `${pct}%`,
                            background: pos ? "#059669" : "#dc2626",
                          }}
                        />
                      </div>
                      <span style={{ color: pos ? "#065f46" : "#991b1b", fontWeight: 700 }}>
                        {pos ? "+" : ""}
                        {d.shap_impact.toFixed(3)}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div className="card">
                <h3>SDG 12 Recoverable Waste Breakdown by Category</h3>
                <p className="stat-sub" style={{ marginBottom: 12 }}>
                  Estimated monthly waste recovery targets prioritized by category share.
                </p>
                {scoreResult.category_waste_breakdown.map((c) => (
                  <div className="bar-row" key={c.category}>
                    <span>{c.category}</span>
                    <div className="bar-track">
                      <div
                        className="bar-fill"
                        style={{ width: `${Math.min(100, c.share_pct * 2.4)}%`, background: "#0ea5e9" }}
                      />
                    </div>
                    <span>{c.estimated_monthly_waste.toLocaleString()} ({c.share_pct}%)</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* ===================== VIEW 3: IMPACT SIMULATOR & MODEL PROOF ===================== */}
      {activeTab === "simulator" && (
        <section>
          <div className="card" style={{ marginBottom: 18 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
              <h2 style={{ margin: 0 }}>Waste-Linked Credit &amp; Resilience Simulator</h2>
              <span className="pill pill-sim">SIMULATED SCENARIO ENGINE</span>
            </div>
            <p className="stat-sub" style={{ marginTop: 6, marginBottom: 14 }}>
              Adjust waste prevention and cash-flow stabilization to see how resource efficiency strengthens liquidity runway and formal credit readiness.
            </p>

            <div className="grid-3" style={{ marginBottom: 16 }}>
              <div className="slider-box">
                <label className="field">
                  SDG 12 Waste Reduction: <strong>{wasteCutPct}%</strong>
                  <input
                    type="range"
                    min="0"
                    max="90"
                    step="5"
                    value={wasteCutPct}
                    onChange={(e) => handleSliderChange(Number(e.target.value), stabilizationPct, horizonMonths)}
                  />
                </label>
              </div>
              <div className="slider-box">
                <label className="field">
                  Cash-Flow Stabilization: <strong>{stabilizationPct}%</strong>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    step="5"
                    value={stabilizationPct}
                    onChange={(e) => handleSliderChange(wasteCutPct, Number(e.target.value), horizonMonths)}
                  />
                </label>
              </div>
              <div className="slider-box">
                <label className="field">
                  Savings Horizon: <strong>{horizonMonths} months</strong>
                  <input
                    type="range"
                    min="1"
                    max="12"
                    step="1"
                    value={horizonMonths}
                    onChange={(e) => handleSliderChange(wasteCutPct, stabilizationPct, Number(e.target.value))}
                  />
                </label>
              </div>
            </div>

            {simResult && (
              <>
                <div className="grid-4" style={{ marginBottom: 14 }}>
                  <div className="stat-card">
                    <div className="stat-label">Simulated Credit Readiness</div>
                    <div className="stat-value">{simResult.simulated_outcome.credit_readiness_pct}%</div>
                    <div className="stat-sub">
                      Uplift: <strong>{simResult.simulated_outcome.credit_uplift_pts >= 0 ? "+" : ""}{simResult.simulated_outcome.credit_uplift_pts} pts</strong> (Simulated)
                    </div>
                  </div>
                  <div className="stat-card">
                    <div className="stat-label">Simulated Runway</div>
                    <div className="stat-value">{simResult.simulated_outcome.emergency_runway_months} mos</div>
                    <div className="stat-sub">
                      Gain: <strong>+{simResult.simulated_outcome.runway_gain_months} mos</strong> (Simulated)
                    </div>
                  </div>
                  <div className="stat-card">
                    <div className="stat-label">SDG 12 Score (After)</div>
                    <div className="stat-value">{simResult.simulated_outcome.sdg12_efficiency_score} / 100</div>
                    <div className="stat-sub">From {simResult.baseline.sdg12_efficiency_score} / 100</div>
                  </div>
                  <div className="stat-card">
                    <div className="stat-label">Annual Waste Avoided</div>
                    <div className="stat-value">{simResult.simulated_outcome.annual_waste_avoided.toLocaleString()}</div>
                    <div className="stat-sub">Monthly: {simResult.simulated_outcome.monthly_waste_avoided.toLocaleString()} (Simulated)</div>
                  </div>
                </div>

                <div className="pathway-banner" style={pathwayStyle(simResult.simulated_outcome.risk_tier)}>
                  <span>Simulated Pathway: {simResult.simulated_outcome.recommended_pathway}</span>
                  <span className="pill pill-sim">Simulated KPIs</span>
                </div>

                <h3 style={{ marginTop: 16 }}>Low / Base / High Scenario KPI Table (Simulated)</h3>
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Scenario</th>
                        <th>Waste Cut</th>
                        <th>Horizon</th>
                        <th>Credit Readiness</th>
                        <th>Credit Uplift</th>
                        <th>Emergency Runway</th>
                        <th>Annual Waste Avoided</th>
                      </tr>
                    </thead>
                    <tbody>
                      {["low", "base", "high"].map((tier) => {
                        const row = simResult.kpi_ranges[tier];
                        return (
                          <tr key={tier}>
                            <td><strong style={{ textTransform: "capitalize" }}>{tier}</strong></td>
                            <td>{row.waste_cut_pct}%</td>
                            <td>{row.horizon_months} mos</td>
                            <td>{row.credit_readiness_pct}%</td>
                            <td>+{row.credit_uplift_pts} pts</td>
                            <td>{row.emergency_runway_months} mos (+{row.runway_gain_months})</td>
                            <td>{row.annual_waste_avoided.toLocaleString()}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="note-box" style={{ marginTop: 12 }}>
                  <strong>Stated Assumptions (Simulated):</strong> {simResult.assumptions.join(" • ")}
                </div>
              </>
            )}
          </div>

          {metricsData && (
            <div className="card">
              <h2>Verified 80/20 Train/Test Validation &amp; Model Benchmarks</h2>
              <div className="grid-2" style={{ marginBottom: 16 }}>
                <div className="slider-box">
                  <h3>Model A: Credit &amp; Resilience ({metricsData.credit_model.champion_model})</h3>
                  <p className="stat-sub">
                    Split: {metricsData.credit_model.train_rows.toLocaleString()} train / {metricsData.credit_model.test_rows.toLocaleString()} test ({metricsData.credit_model.split})
                  </p>
                  <p>
                    <strong>Accuracy:</strong> {(metricsData.credit_model.accuracy * 100).toFixed(2)}% &nbsp;|&nbsp;
                    <strong>ROC-AUC:</strong> {metricsData.credit_model.roc_auc} &nbsp;|&nbsp;
                    <strong>PR-AUC:</strong> {metricsData.credit_model.pr_auc} &nbsp;|&nbsp;
                    <strong>F1:</strong> {metricsData.credit_model.f1_score} &nbsp;|&nbsp;
                    <strong>Brier:</strong> {metricsData.credit_model.brier_score}
                  </p>
                </div>
                <div className="slider-box">
                  <h3>Model B: SDG 12 Waste ({metricsData.sdg12_model.champion_model})</h3>
                  <p className="stat-sub">
                    Split: {metricsData.sdg12_model.train_rows.toLocaleString()} train / {metricsData.sdg12_model.test_rows.toLocaleString()} test ({metricsData.sdg12_model.split})
                  </p>
                  <p>
                    <strong>R²:</strong> {metricsData.sdg12_model.r2_score} &nbsp;|&nbsp;
                    <strong>MAE:</strong> {metricsData.sdg12_model.mae} &nbsp;|&nbsp;
                    <strong>RMSE:</strong> {metricsData.sdg12_model.rmse}
                  </p>
                </div>
              </div>

              <div className="grid-2">
                {(metricsData.graph_urls || []).map((url) => (
                  <img key={url} src={`${API_BASE}${url}`} alt={url} className="graph-img" />
                ))}
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}

import React from "react";
import { ArrowRight, FlaskConical, Leaf, ShieldCheck, Sliders, Sparkles } from "lucide-react";

function pathwayStyle(riskTier = "") {
  if (riskTier.startsWith("Low Risk")) {
    return { background: "#ecfdf5", color: "#065f46", border: "1px solid #6ee7b7" };
  }
  if (riskTier.startsWith("Moderate Risk")) {
    return { background: "#fffbeb", color: "#92400e", border: "1px solid #fcd34d" };
  }
  return { background: "#fef2f2", color: "#991b1b", border: "1px solid #fca5a5" };
}

export default function SimulatorTab({
  presets,
  activePreset,
  wasteCutPct,
  stabilizationPct,
  horizonMonths,
  simResult,
  onSelectPreset,
  onSliderChange,
}) {
  const activeLabel = presets?.[activePreset]?.label || "Custom Merchant Profile";

  return (
    <section className="stack-lg">
      <div className="card">
        <div className="card-header-row">
          <div>
            <div className="title-with-badge">
              <h2>Waste-Linked Credit Impact Simulator</h2>
              <span className="pill pill-sim">
                <FlaskConical size={13} /> SIMULATED
              </span>
            </div>
            <p className="muted-sub">
              Explore how cutting SDG 12 consumption waste &amp; stabilizing cash flow rebuilds emergency runway and formal credit readiness for <strong>{activeLabel}</strong>.
            </p>
          </div>
          <div className="preset-pills">
            {Object.entries(presets || {}).map(([key, p]) => (
              <button
                key={key}
                type="button"
                className={`pill-btn ${activePreset === key ? "active" : ""}`}
                onClick={() => onSelectPreset(key)}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {/* 3 Interactive Sliders */}
        <div className="grid-3" style={{ marginBottom: 18 }}>
          <div className="slider-box">
            <div className="slider-head">
              <span><Leaf size={14} /> SDG 12 Waste Reduction</span>
              <span className="slider-chip">{wasteCutPct}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="90"
              step="5"
              value={wasteCutPct}
              onChange={(e) => onSliderChange(Number(e.target.value), stabilizationPct, horizonMonths)}
            />
            <div className="slider-scale"><span>0%</span><span>45%</span><span>90%</span></div>
          </div>

          <div className="slider-box">
            <div className="slider-head">
              <span><Sliders size={14} /> Cash-Flow Stabilization</span>
              <span className="slider-chip">{stabilizationPct}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="100"
              step="5"
              value={stabilizationPct}
              onChange={(e) => onSliderChange(wasteCutPct, Number(e.target.value), horizonMonths)}
            />
            <div className="slider-scale"><span>0%</span><span>50%</span><span>100%</span></div>
          </div>

          <div className="slider-box">
            <div className="slider-head">
              <span><Sparkles size={14} /> Savings Horizon</span>
              <span className="slider-chip">{horizonMonths} mos</span>
            </div>
            <input
              type="range"
              min="1"
              max="12"
              step="1"
              value={horizonMonths}
              onChange={(e) => onSliderChange(wasteCutPct, stabilizationPct, Number(e.target.value))}
            />
            <div className="slider-scale"><span>1 mo</span><span>6 mos</span><span>12 mos</span></div>
          </div>
        </div>

        {simResult && (
          <>
            {/* 4 Before -> After Delta Cards */}
            <div className="grid-4" style={{ marginBottom: 16 }}>
              <div className="delta-card">
                <div className="delta-top">
                  <span>Credit Readiness</span>
                  <span className="sim-micro-tag">SIMULATED</span>
                </div>
                <div className="delta-values">
                  <span className="before">{simResult.baseline.formal_credit_readiness_pct}%</span>
                  <ArrowRight size={15} className="arrow" />
                  <span className="after">{simResult.simulated_outcome.credit_readiness_pct}%</span>
                </div>
                <div className={`delta-gain ${simResult.simulated_outcome.credit_uplift_pts >= 0 ? "pos" : "neg"}`}>
                  {simResult.simulated_outcome.credit_uplift_pts >= 0 ? "+" : ""}
                  {simResult.simulated_outcome.credit_uplift_pts} pts uplift
                </div>
              </div>

              <div className="delta-card">
                <div className="delta-top">
                  <span>Emergency Runway</span>
                  <span className="sim-micro-tag">SIMULATED</span>
                </div>
                <div className="delta-values">
                  <span className="before">{simResult.baseline.emergency_runway_months}m</span>
                  <ArrowRight size={15} className="arrow" />
                  <span className="after">{simResult.simulated_outcome.emergency_runway_months}m</span>
                </div>
                <div className="delta-gain pos">
                  +{simResult.simulated_outcome.runway_gain_months} mos buffer
                </div>
              </div>

              <div className="delta-card">
                <div className="delta-top">
                  <span>SDG 12 Score</span>
                  <span className="sim-micro-tag">SIMULATED</span>
                </div>
                <div className="delta-values">
                  <span className="before">{simResult.baseline.sdg12_efficiency_score}</span>
                  <ArrowRight size={15} className="arrow" />
                  <span className="after">{simResult.simulated_outcome.sdg12_efficiency_score}</span>
                </div>
                <div className="delta-gain pos">Out of 100 index</div>
              </div>

              <div className="delta-card">
                <div className="delta-top">
                  <span>Annual Waste Avoided</span>
                  <span className="sim-micro-tag">SIMULATED</span>
                </div>
                <div className="delta-values">
                  <span className="after">{simResult.simulated_outcome.annual_waste_avoided.toLocaleString()}</span>
                </div>
                <div className="delta-gain pos">
                  {simResult.simulated_outcome.monthly_waste_avoided.toLocaleString()} / mo recovered
                </div>
              </div>
            </div>

            {/* Pathway Transition */}
            <div className="pathway-compare">
              <div className="pathway-box">
                <span className="pathway-kicker">Baseline Pathway</span>
                <strong>{simResult.baseline.risk_tier}</strong>
                <span>{simResult.baseline.recommended_pathway}</span>
              </div>
              <div className="pathway-arrow">
                <ArrowRight size={20} />
              </div>
              <div className="pathway-box" style={pathwayStyle(simResult.simulated_outcome.risk_tier)}>
                <span className="pathway-kicker">Simulated Pathway</span>
                <strong>{simResult.simulated_outcome.risk_tier}</strong>
                <span>{simResult.simulated_outcome.recommended_pathway}</span>
              </div>
            </div>

            {/* Low / Base / High Scenarios Table */}
            <div className="sub-panel" style={{ marginTop: 18 }}>
              <div className="sub-panel-head">
                <h3>Low / Base / High Scenario KPI Matrix</h3>
                <span className="pill pill-sim">Simulated Scenarios</span>
              </div>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Scenario</th>
                      <th>Waste Cut</th>
                      <th>Horizon</th>
                      <th>Credit Readiness</th>
                      <th>Credit Uplift</th>
                      <th>SDG 12 Score</th>
                      <th>Emergency Runway</th>
                      <th>Annual Waste Avoided</th>
                    </tr>
                  </thead>
                  <tbody>
                    {["low", "base", "high"].map((tier) => {
                      const row = simResult.kpi_ranges[tier];
                      return (
                        <tr key={tier}>
                          <td>
                            <strong style={{ textTransform: "capitalize" }}>{tier} Scenario</strong>
                          </td>
                          <td className="num">{row.waste_cut_pct}%</td>
                          <td className="num">{row.horizon_months} mos</td>
                          <td className="num"><strong>{row.credit_readiness_pct}%</strong></td>
                          <td className="num" style={{ color: "#059669", fontWeight: 700 }}>
                            {row.credit_uplift_pts >= 0 ? "+" : ""}{row.credit_uplift_pts} pts
                          </td>
                          <td className="num">{row.sdg12_efficiency_score} / 100</td>
                          <td className="num">
                            {row.emergency_runway_months} mos (+{row.runway_gain_months})
                          </td>
                          <td className="num">{row.annual_waste_avoided.toLocaleString()}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="note-box" style={{ marginTop: 14 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 4 }}>
                <ShieldCheck size={15} />
                <strong>Stated Pass-Through Assumptions (SIMULATED):</strong>
              </div>
              <ul className="assumptions-list">
                {(simResult.assumptions || []).map((a, idx) => (
                  <li key={idx}>{a}</li>
                ))}
              </ul>
            </div>
          </>
        )}
      </div>
    </section>
  );
}

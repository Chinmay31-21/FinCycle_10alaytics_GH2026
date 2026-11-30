import React, { useMemo } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ArrowRight, FlaskConical, Leaf, ShieldCheck, Sliders, Sparkles } from "lucide-react";

function pathwayStyle(riskTier = "") {
  if (riskTier.startsWith("Low Risk")) {
    return {
      background: "rgba(16, 185, 129, 0.14)",
      color: "#6ee7b7",
      border: "1px solid rgba(16, 185, 129, 0.45)",
    };
  }
  if (riskTier.startsWith("Moderate Risk")) {
    return {
      background: "rgba(249, 115, 22, 0.15)",
      color: "#fdba74",
      border: "1px solid rgba(249, 115, 22, 0.48)",
    };
  }
  return {
    background: "rgba(239, 68, 68, 0.16)",
    color: "#fca5a5",
    border: "1px solid rgba(239, 68, 68, 0.5)",
  };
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

  // Multi-month trajectory chart calculated instantaneously from baseline & simulated outputs
  const trajectoryData = useMemo(() => {
    if (!simResult) return [];
    const baseCredit = Number(simResult.baseline.formal_credit_readiness_pct || 0);
    const simCredit = Number(simResult.simulated_outcome.credit_readiness_pct || 0);
    const baseRunway = Number(simResult.baseline.emergency_runway_months || 0);
    const simRunway = Number(simResult.simulated_outcome.emergency_runway_months || 0);
    const monthlyAvoided = Number(simResult.simulated_outcome.monthly_waste_avoided || 0);

    const points = [];
    for (let m = 0; m <= horizonMonths; m += 1) {
      const t = horizonMonths > 0 ? m / horizonMonths : 1;
      points.push({
        month: `M${m}`,
        creditReadiness: Number((baseCredit + (simCredit - baseCredit) * t).toFixed(2)),
        runwayMonths: Number((baseRunway + (simRunway - baseRunway) * t).toFixed(2)),
        cumulativeCashSaved: Math.round(monthlyAvoided * m),
      });
    }
    return points;
  }, [simResult, horizonMonths]);

  // Low / Selected / High scenario comparison chart data
  const scenarioChartData = useMemo(() => {
    if (!simResult) return [];
    return [
      {
        name: "Baseline",
        CreditReadiness: simResult.baseline.formal_credit_readiness_pct,
        SDG12Score: simResult.baseline.sdg12_efficiency_score,
      },
      {
        name: "Low (25%/3m)",
        CreditReadiness: simResult.kpi_ranges.low.credit_readiness_pct,
        SDG12Score: simResult.kpi_ranges.low.sdg12_efficiency_score,
      },
      {
        name: `Selected (${wasteCutPct}%/${horizonMonths}m)`,
        CreditReadiness: simResult.simulated_outcome.credit_readiness_pct,
        SDG12Score: simResult.simulated_outcome.sdg12_efficiency_score,
      },
      {
        name: "High (75%/12m)",
        CreditReadiness: simResult.kpi_ranges.high.credit_readiness_pct,
        SDG12Score: simResult.kpi_ranges.high.sdg12_efficiency_score,
      },
    ];
  }, [simResult, wasteCutPct, horizonMonths]);

  return (
    <section className="stack-lg">
      <div className="card card-glow-orange">
        <div className="card-header-row">
          <div>
            <div className="title-with-badge">
              <h2>Waste-Linked Credit Impact Simulator</h2>
              <span className="pill pill-sim">
                <FlaskConical size={13} /> SIMULATED
              </span>
            </div>
            <p className="muted-sub">
              Drag any slider to watch cash buffer, emergency runway, and credit readiness charts recalculate live for{" "}
              <strong style={{ color: "#fff" }}>{activeLabel}</strong>.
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
              <span><Leaf size={14} color="#34d399" /> SDG 12 Waste Reduction</span>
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
              <span><Sliders size={14} color="#38bdf8" /> Cash-Flow Stabilization</span>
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
              <span><Sparkles size={14} color="#fb923c" /> Savings Horizon</span>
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
                  <span className="after" style={{ color: "#38bdf8" }}>
                    {simResult.simulated_outcome.credit_readiness_pct}%
                  </span>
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
                  <span className="after" style={{ color: "#34d399" }}>
                    {simResult.simulated_outcome.emergency_runway_months}m
                  </span>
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
                  <span className="after" style={{ color: "#fb923c" }}>
                    {simResult.simulated_outcome.sdg12_efficiency_score}
                  </span>
                </div>
                <div className={`delta-gain ${(simResult.simulated_outcome.sdg12_score_gain ?? 0) >= 0 ? "pos" : "neg"}`}>
                  {(simResult.simulated_outcome.sdg12_score_gain ?? 0) >= 0 ? "+" : ""}
                  {simResult.simulated_outcome.sdg12_score_gain ?? 0} pts (rem. waste{" "}
                  {simResult.simulated_outcome.projected_remaining_monthly_waste?.toLocaleString()})
                </div>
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

            {/* Empirical ML Counterfactual vs. Stated Pass-Through Decomposition */}
            {simResult.simulated_outcome.uplift_decomposition && (
              <div className="sub-panel" style={{ marginBottom: 16 }}>
                <div className="sub-panel-head" style={{ marginBottom: 10 }}>
                  <div>
                    <h3>Credit Uplift Attribution: Empirical ML Counterfactual vs. Stated Assumptions</h3>
                    <p className="muted-sub">
                      Separates pure Model A cash-buffer movement from stated DTI relief and behavioral repayment assumptions.
                    </p>
                  </div>
                  <span className="pill pill-blue">Zero Hidden Assumptions</span>
                </div>
                <div className="grid-4">
                  <div className="decomp-step">
                    <span className="decomp-tag">Baseline Score</span>
                    <strong>{simResult.simulated_outcome.uplift_decomposition.baseline_credit_pct}%</strong>
                    <small>Current profile Model A score</small>
                  </div>
                  <div className="decomp-step decomp-step-ml">
                    <span className="decomp-tag">1. Cash Buffer Only (ML)</span>
                    <strong style={{ color: "#38bdf8" }}>
                      {simResult.simulated_outcome.uplift_decomposition.liquidity_only_credit_pct}%
                    </strong>
                    <small style={{ color: "#34d399" }}>
                      +{simResult.simulated_outcome.uplift_decomposition.liquidity_gain_pts} pts · Model A liquidity alone
                    </small>
                  </div>
                  <div className="decomp-step">
                    <span className="decomp-tag">2. + DTI Paydown (Assumed)</span>
                    <strong style={{ color: "#fdba74" }}>
                      {simResult.simulated_outcome.uplift_decomposition.liquidity_plus_dti_pct}%
                    </strong>
                    <small style={{ color: "#fb923c" }}>
                      +{simResult.simulated_outcome.uplift_decomposition.dti_relief_gain_pts} pts · debt-service relief
                    </small>
                  </div>
                  <div className="decomp-step">
                    <span className="decomp-tag">3. + Stability (Assumed)</span>
                    <strong style={{ color: "#34d399" }}>
                      {simResult.simulated_outcome.uplift_decomposition.full_simulated_credit_pct}%
                    </strong>
                    <small style={{ color: "#6ee7b7" }}>
                      +{simResult.simulated_outcome.uplift_decomposition.stabilization_gain_pts} pts · fewer late cycles
                    </small>
                  </div>
                </div>
              </div>
            )}

            {/* Real-Time Recharts Simulation Curves */}
            <div className="grid-2" style={{ marginBottom: 16 }}>
              <div className="sub-panel">
                <div className="sub-panel-head">
                  <h3>Live Multi-Month Credit &amp; Runway Trajectory</h3>
                  <span className="sim-micro-tag">SIMULATED</span>
                </div>
                <div className="chart-wrap">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={trajectoryData} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
                      <defs>
                        <linearGradient id="simBlue" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.45} />
                          <stop offset="95%" stopColor="#3b82f6" stopOpacity={0.02} />
                        </linearGradient>
                        <linearGradient id="simGreen" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#10b981" stopOpacity={0.45} />
                          <stop offset="95%" stopColor="#10b981" stopOpacity={0.02} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid stroke="rgba(255,255,255,0.08)" strokeDasharray="3 3" />
                      <XAxis dataKey="month" stroke="#94a3b8" fontSize={11} />
                      <YAxis yAxisId="left" domain={[0, 100]} stroke="#38bdf8" fontSize={11} />
                      <YAxis yAxisId="right" orientation="right" stroke="#34d399" fontSize={11} />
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
                        yAxisId="left"
                        type="monotone"
                        dataKey="creditReadiness"
                        name="Credit Readiness %"
                        stroke="#38bdf8"
                        fill="url(#simBlue)"
                        strokeWidth={2.5}
                      />
                      <Area
                        yAxisId="right"
                        type="monotone"
                        dataKey="runwayMonths"
                        name="Emergency Runway (mos)"
                        stroke="#34d399"
                        fill="url(#simGreen)"
                        strokeWidth={2.5}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="sub-panel">
                <div className="sub-panel-head">
                  <h3>Baseline vs. Scenario Uplift Comparison</h3>
                  <span className="sim-micro-tag">SIMULATED</span>
                </div>
                <div className="chart-wrap">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={scenarioChartData} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
                      <CartesianGrid stroke="rgba(255,255,255,0.08)" strokeDasharray="3 3" />
                      <XAxis dataKey="name" stroke="#94a3b8" fontSize={10} />
                      <YAxis domain={[0, 100]} stroke="#94a3b8" fontSize={11} />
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
                      <Bar dataKey="CreditReadiness" name="Credit Readiness %" fill="#3b82f6" radius={[5, 5, 0, 0]} />
                      <Bar dataKey="SDG12Score" name="SDG 12 Score" fill="#f97316" radius={[5, 5, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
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
                          <td><strong style={{ textTransform: "capitalize" }}>{tier} Scenario</strong></td>
                          <td className="num">{row.waste_cut_pct}%</td>
                          <td className="num">{row.horizon_months} mos</td>
                          <td className="num"><strong style={{ color: "#38bdf8" }}>{row.credit_readiness_pct}%</strong></td>
                          <td className="num" style={{ color: "#34d399", fontWeight: 700 }}>
                            {row.credit_uplift_pts >= 0 ? "+" : ""}{row.credit_uplift_pts} pts
                          </td>
                          <td className="num">
                            {row.sdg12_efficiency_score} / 100{" "}
                            {row.sdg12_score_gain !== undefined && (
                              <small style={{ color: "#fb923c" }}>(+{row.sdg12_score_gain})</small>
                            )}
                          </td>
                          <td className="num">{row.emergency_runway_months} mos (+{row.runway_gain_months})</td>
                          <td className="num" style={{ color: "#fb923c", fontWeight: 600 }}>
                            {row.annual_waste_avoided.toLocaleString()}
                          </td>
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

import React, { useEffect, useState } from "react";
import {
  Award,
  Briefcase,
  CheckCircle2,
  Database,
  FileText,
  Maximize2,
  RefreshCw,
  Scale,
  Shield,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import { fetchJson, getApiBase } from "../api";

export default function HistoryProofTab({
  assessments,
  loadingAssessments,
  metricsData,
  onRefreshAssessments,
  onLoadAssessment,
  onDeleteAssessment,
}) {
  const [lightboxUrl, setLightboxUrl] = useState(null);
  const [fairnessData, setFairnessData] = useState(null);
  const apiBase = getApiBase();

  useEffect(() => {
    fetchJson("/api/fairness")
      .then((d) => setFairnessData(d))
      .catch(() => setFairnessData(null));
  }, []);

  return (
    <section className="stack-lg">
      {/* Saved SQLite Assessment History */}
      <div className="card card-glow-blue">
        <div className="card-header-row">
          <div>
            <h2>Saved Merchant Assessments (SQLite · <code>fincycle.db</code>)</h2>
            <p className="muted-sub">
              Reload any persisted run back into the Dual Scorer &amp; Simulator, or remove test snapshots.
            </p>
          </div>
          <button
            type="button"
            className="btn-secondary"
            onClick={onRefreshAssessments}
            disabled={loadingAssessments}
          >
            <RefreshCw size={14} className={loadingAssessments ? "spin" : ""} /> Refresh History
          </button>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>Owner</th>
                <th>Timestamp</th>
                <th>Merchant Profile</th>
                <th>Credit Readiness</th>
                <th>SDG 12 Score</th>
                <th>Monthly Waste</th>
                <th>Risk Tier</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {(assessments || []).map((item) => (
                <tr key={item.id}>
                  <td className="mono-tag">#{item.id}</td>
                  <td><span className="chip-muted">{item.user_email || "demo@fincycle.ai"}</span></td>
                  <td>{new Date(item.created_at).toLocaleString()}</td>
                  <td><strong>{item.profile_label}</strong></td>
                  <td className="num"><strong style={{ color: "#38bdf8" }}>{item.formal_credit_readiness_pct}%</strong></td>
                  <td className="num" style={{ color: "#34d399", fontWeight: 600 }}>{item.sdg12_efficiency_score} / 100</td>
                  <td className="num">{Number(item.predicted_monthly_waste).toLocaleString()}</td>
                  <td><span className="chip-muted">{item.risk_tier}</span></td>
                  <td>
                    <div className="row-actions">
                      <button
                        type="button"
                        className="btn-mini-primary"
                        onClick={() => onLoadAssessment(item)}
                      >
                        <UploadCloud size={13} /> Load into Scorer
                      </button>
                      <button
                        type="button"
                        className="btn-mini-danger"
                        onClick={() => onDeleteAssessment(item.id)}
                        title="Delete from SQLite"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {(!assessments || assessments.length === 0) && (
                <tr>
                  <td colSpan={9} className="empty-cell">
                    <Database size={16} style={{ verticalAlign: "middle", marginRight: 6 }} />
                    No saved assessments in SQLite yet. Run a calculation in <strong>Dual Scorer</strong> and click <strong>Save Snapshot</strong>.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Verified 80/20 Train/Test Proof & Calibration */}
      {metricsData && (
        <div className="card card-glow-green">
          <div className="card-header-row">
            <div>
              <h2>Verified 80/20 Train/Test Proof &amp; Calibration Diagnostics</h2>
              <p className="muted-sub">
                Held-out evaluation metrics generated directly by <code>train_fincycle.py</code> across 50,000 combined rows.
              </p>
            </div>
            <span className="pill pill-ok">
              <Award size={14} /> Champion: {metricsData.credit_model.champion_model} [{metricsData.credit_model.calibration_method}]
            </span>
          </div>

          <div className="grid-2" style={{ marginBottom: 18 }}>
            <div className="sub-panel">
              <h3>
                Model A: Credit &amp; Resilience ({metricsData.credit_model.champion_model} ·{" "}
                {metricsData.credit_model.calibration_method})
              </h3>
              <p className="muted-sub" style={{ marginBottom: 10 }}>
                {metricsData.credit_model.split} ({metricsData.credit_model.train_rows.toLocaleString()} train /{" "}
                {metricsData.credit_model.test_rows.toLocaleString()} test)
              </p>

              <div className="proof-pills">
                <span>Acc: <strong>{(metricsData.credit_model.accuracy * 100).toFixed(2)}%</strong></span>
                <span>ROC-AUC: <strong style={{ color: "#38bdf8" }}>{metricsData.credit_model.roc_auc}</strong></span>
                <span>PR-AUC: <strong>{metricsData.credit_model.pr_auc}</strong></span>
                <span>F1: <strong>{metricsData.credit_model.f1_score}</strong></span>
                <span>Brier: <strong>{metricsData.credit_model.brier_score}</strong></span>
                <span>ECE: <strong style={{ color: "#34d399" }}>{metricsData.credit_model.ece}</strong></span>
              </div>

              {metricsData.credit_model.calibration_comparison && (
                <div className="table-wrap" style={{ marginTop: 12 }}>
                  <table>
                    <thead>
                      <tr>
                        <th>Calibration (5-Fold CV)</th>
                        <th>ROC-AUC</th>
                        <th>Brier</th>
                        <th>ECE</th>
                      </tr>
                    </thead>
                    <tbody>
                      {Object.entries(metricsData.credit_model.calibration_comparison).map(([method, vals]) => (
                        <tr key={method}>
                          <td>
                            <strong>{method}</strong>{" "}
                            {method === metricsData.credit_model.calibration_method && (
                              <CheckCircle2 size={13} color="#34d399" style={{ verticalAlign: "middle" }} />
                            )}
                          </td>
                          <td className="num">{vals.roc_auc}</td>
                          <td className="num">{vals.brier_score}</td>
                          <td className="num"><strong style={{ color: "#34d399" }}>{vals.ece}</strong></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="sub-panel">
              <h3>Model B: SDG 12 Waste Regressor ({metricsData.sdg12_model.champion_model})</h3>
              <p className="muted-sub" style={{ marginBottom: 10 }}>
                {metricsData.sdg12_model.split} ({metricsData.sdg12_model.train_rows.toLocaleString()} train /{" "}
                {metricsData.sdg12_model.test_rows.toLocaleString()} test)
              </p>

              <div className="proof-pills">
                <span>R²: <strong style={{ color: "#fb923c" }}>{metricsData.sdg12_model.r2_score}</strong></span>
                <span>MAE: <strong>{metricsData.sdg12_model.mae}</strong></span>
                <span>RMSE: <strong>{metricsData.sdg12_model.rmse}</strong></span>
                <span>Median Waste: <strong>{metricsData.sdg12_model.median_monthly_waste}</strong></span>
              </div>

              {metricsData.sdg12_model.benchmarks && (
                <div className="table-wrap" style={{ marginTop: 12 }}>
                  <table>
                    <thead>
                      <tr>
                        <th>Model Benchmark</th>
                        <th>R²</th>
                        <th>MAE</th>
                        <th>RMSE</th>
                      </tr>
                    </thead>
                    <tbody>
                      {Object.entries(metricsData.sdg12_model.benchmarks).map(([name, vals]) => (
                        <tr key={name}>
                          <td>
                            <strong>{name}</strong>{" "}
                            {name === metricsData.sdg12_model.champion_model && (
                              <CheckCircle2 size={13} color="#34d399" style={{ verticalAlign: "middle" }} />
                            )}
                          </td>
                          <td className="num"><strong style={{ color: "#fb923c" }}>{vals.r2_score}</strong></td>
                          <td className="num">{vals.mae}</td>
                          <td className="num">{vals.rmse}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>

          <div className="grid-2">
            {(metricsData.graph_urls || []).map((url) => (
              <button
                key={url}
                type="button"
                className="graph-card"
                onClick={() => setLightboxUrl(`${apiBase}${url}`)}
              >
                <img src={`${apiBase}${url}`} alt={url} className="graph-img" />
                <span className="graph-zoom-hint">
                  <Maximize2 size={13} /> Click to enlarge
                </span>
              </button>
            ))}
          </div>

          {metricsData.transparency_notes && (
            <div className="note-box" style={{ marginTop: 16 }}>
              <strong>Model Transparency Notes:</strong>
              <ul className="assumptions-list">
                {metricsData.transparency_notes.map((n, i) => (
                  <li key={i}>{n}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* Held-Out Fairness & Segment-Level Audit */}
      <div className="card card-glow-blue">
        <div className="card-header-row">
          <div>
            <h2>Held-Out Fairness, Demographic Parity &amp; Calibration Audit</h2>
            <p className="muted-sub">
              Evaluated strictly out-of-sample on the 6,000-row 20% stratified test split using the 4/5ths rule (DP &ge; 0.80) and Equal Opportunity TPR gap.
            </p>
          </div>
          <span className="pill pill-ok">
            <Scale size={14} /> 6,000 Held-Out Test Rows
          </span>
        </div>

        {fairnessData && fairnessData.segment_analysis ? (
          <>
            <div className="grid-2" style={{ marginBottom: 14 }}>
              {Object.entries(fairnessData.segment_analysis).map(([attr, seg]) => {
                const isPass = seg.assessment?.startsWith("Pass");
                return (
                  <div className="sub-panel" key={attr}>
                    <div className="sub-panel-head" style={{ marginBottom: 8 }}>
                      <h3>{attr.replace(/_/g, " ")}</h3>
                      <span className={`pill ${isPass ? "pill-ok" : "pill-primary"}`}>
                        DP {seg.demographic_parity_ratio} · {seg.assessment}
                      </span>
                    </div>
                    <div className="table-wrap">
                      <table>
                        <thead>
                          <tr>
                            <th>Group</th>
                            <th>Count</th>
                            <th>Approval</th>
                            <th>TPR</th>
                            <th>ROC-AUC</th>
                            <th>ECE</th>
                          </tr>
                        </thead>
                        <tbody>
                          {Object.entries(seg.groups).map(([grp, vals]) => (
                            <tr key={grp}>
                              <td><strong>{grp}</strong></td>
                              <td className="num">{vals.count.toLocaleString()}</td>
                              <td className="num" style={{ color: "#38bdf8", fontWeight: 600 }}>
                                {(vals.approval_rate * 100).toFixed(1)}%
                              </td>
                              <td className="num">{(vals.tpr * 100).toFixed(1)}%</td>
                              <td className="num">{vals.roc_auc}</td>
                              <td className="num">{vals.ece}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <div className="muted-sub" style={{ marginTop: 8, fontSize: "0.75rem", lineHeight: 1.45 }}>
                      EO TPR Gap: <strong>{(seg.equal_opportunity_diff * 100).toFixed(1)} pp</strong> · AUC Spread:{" "}
                      <strong>{seg.auc_spread}</strong> — {seg.note}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="note-box">
              <strong>Audit Summary:</strong> {fairnessData.overall_assessment}
              {fairnessData.mitigation_notes && (
                <ul className="assumptions-list" style={{ marginTop: 6 }}>
                  {fairnessData.mitigation_notes.map((note, idx) => (
                    <li key={idx}>{note}</li>
                  ))}
                </ul>
              )}
            </div>
          </>
        ) : (
          <div className="empty-state">
            Loading held-out segment fairness metrics from <code>/api/fairness</code>...
          </div>
        )}
      </div>

      {/* Honest PoC Scope, Feature Crosswalk & Production Data Roadmap */}
      <div className="card card-glow-orange">
        <div className="card-header-row">
          <div>
            <h2>Honest Limits: Proof-of-Concept Scope &amp; Production Data Crosswalk</h2>
            <p className="muted-sub">
              FinCycle is a proof-of-concept pipeline built on public proxy datasets — below is how each proxy signal maps to real merchant payment &amp; inventory feeds in production.
            </p>
          </div>
          <span className="pill pill-primary">
            <FileText size={14} /> PoC &rarr; Production Bridge
          </span>
        </div>

        <div className="table-wrap" style={{ marginBottom: 14 }}>
          <table>
            <thead>
              <tr>
                <th>PoC Proxy Feature</th>
                <th>Merchant Cash-Flow Equivalent</th>
                <th>Production Data Source Needed</th>
                <th>Scope Status</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><code>Monthly_Income</code> / <code>Liquidity_Months</code></td>
                <td>Net merchant settlement inflows &amp; cash runway</td>
                <td>UPI Account Aggregator / M-Pesa Daraja G2 90-day ledger</td>
                <td><span className="pill pill-ok">Calibrated Proxy</span></td>
              </tr>
              <tr>
                <td><code>Debt_To_Income_Ratio</code> / <code>Late_Payments</code></td>
                <td>Supplier credit burden &amp; installment discipline</td>
                <td>Standing debits, Paybill repayments &amp; MFI loan tape</td>
                <td><span className="pill pill-ok">Calibrated Proxy</span></td>
              </tr>
              <tr>
                <td><code>Potential_Savings_*</code> (Model B)</td>
                <td>Overstock lockup, split restock freight, utility drift</td>
                <td>Zoho Inventory / POS SKU velocity + supplier invoice feed</td>
                <td><span className="pill pill-primary">Survey Proxy</span></td>
              </tr>
              <tr>
                <td>Weekly Inflow Volatility &amp; Physical Spoilage</td>
                <td>Day-by-day sales variance &amp; perishables markdowns</td>
                <td>Merchant POS webhooks + cold-chain / SKU spoilage logs</td>
                <td><span className="pill pill-health-err">Production-Only</span></td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="note-box">
          <strong>Dataset Boundary Statement:</strong> Model A trains strictly on the 30,000-row{" "}
          <code>loan_approval_dataset.csv</code>, Model B trains on 20,000 rows of <code>data.csv</code>, and macro context
          uses 24 economies from Global Findex 2025 + IMF. Because consumer and consumption rows lack shared merchant IDs, they remain decoupled until pilot deployment with partner MFIs.
        </div>
      </div>

      {/* Business Case, Unit Economics, Pilot Path & Regulatory Compliance */}
      <div className="card">
        <div className="card-header-row">
          <div>
            <h2>B2B2C Unit Economics, Go-To-Market Pilot &amp; Regulatory Compliance</h2>
            <p className="muted-sub">
              Designed for realistic LMIC micro-loan economics (~$300–$1,500 working-capital tickets) with market-specific data protection alignment.
            </p>
          </div>
          <span className="pill pill-blue">
            <Briefcase size={14} /> Commercial &amp; Compliance
          </span>
        </div>

        <div className="grid-4" style={{ marginBottom: 16 }}>
          <div className="sub-panel">
            <span className="mini-label">B2B API Pricing</span>
            <strong style={{ display: "block", fontSize: "1.1rem", color: "#38bdf8", marginTop: 4 }}>
              $0.75 / score call
            </strong>
            <span className="muted-sub" style={{ fontSize: "0.75rem" }}>
              Or $499/mo SaaS tier (1,000 scores) + 0.25% Green loan origination fee; free for merchants.
            </span>
          </div>
          <div className="sub-panel">
            <span className="mini-label">Unit Margin &amp; Break-Even</span>
            <strong style={{ display: "block", fontSize: "1.1rem", color: "#34d399", marginTop: 4 }}>
              ~88% Gross Margin
            </strong>
            <span className="muted-sub" style={{ fontSize: "0.75rem" }}>
              &lt;$0.01 XGBoost/SHAP compute per call; ~450 scored applications/mo covers lean infra &amp; Ops.
            </span>
          </div>
          <div className="sub-panel">
            <span className="mini-label">Phase 1 GTM Pilot</span>
            <strong style={{ display: "block", fontSize: "1.1rem", color: "#fdba74", marginTop: 4 }}>
              1 MFI + 1 PSP
            </strong>
            <span className="muted-sub" style={{ fontSize: "0.75rem" }}>
              90-day shadow-scoring pilot on 500 merchants with an NBFC/MFI &amp; POS/mobile-money aggregator.
            </span>
          </div>
          <div className="sub-panel">
            <span className="mini-label"><Shield size={12} /> Adverse Action</span>
            <strong style={{ display: "block", fontSize: "1.1rem", color: "#fff", marginTop: 4 }}>
              TreeSHAP + Calibrated
            </strong>
            <span className="muted-sub" style={{ fontSize: "0.75rem" }}>
              Isotonic probabilities + human-readable reason codes built for regulated underwriting review.
            </span>
          </div>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Target Market</th>
                <th>Data Protection Law</th>
                <th>Consent &amp; Licensing Obligation</th>
                <th>Credit Explainability Fit</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><strong>India</strong></td>
                <td>DPDP Act 2023 + RBI Digital Lending Guidelines</td>
                <td>Explicit itemized purpose consent via RBI Account Aggregator (no screen scraping)</td>
                <td>TreeSHAP reason codes + Key Fact Statement transparency</td>
              </tr>
              <tr>
                <td><strong>Nigeria</strong></td>
                <td>Nigeria Data Protection Act (NDPA 2023) / NDPR</td>
                <td>NITDA/NDPC lawful basis &amp; CBN Open Banking consent token</td>
                <td>Fairness audit across regions + thin-file cash-flow bridge</td>
              </tr>
              <tr>
                <td><strong>Kenya</strong></td>
                <td>Data Protection Act 2019 + CBK CRB Regulations</td>
                <td>ODPC registration + Safaricom Daraja OAuth merchant authorization</td>
                <td>Calibrated risk tiers replacing punitive blacklisting</td>
              </tr>
              <tr>
                <td><strong>Ghana</strong></td>
                <td>Data Protection Act 2012 (Act 843)</td>
                <td>Data Protection Commission registration + GhIPSS / MoMo consent</td>
                <td>Audit-logged snapshots via SQLite/Postgres compliance trail</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {lightboxUrl && (
        <div
          className="modal-backdrop"
          onClick={() => setLightboxUrl(null)}
          role="dialog"
          aria-modal="true"
        >
          <div className="lightbox-card" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="lightbox-close"
              onClick={() => setLightboxUrl(null)}
              aria-label="Close chart preview"
            >
              <X size={18} />
            </button>
            <img src={lightboxUrl} alt="Validation Chart Enlarged" className="lightbox-img" />
          </div>
        </div>
      )}
    </section>
  );
}

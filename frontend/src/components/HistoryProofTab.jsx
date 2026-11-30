import React, { useState } from "react";
import { Award, CheckCircle2, Database, Maximize2, RefreshCw, Trash2, UploadCloud, X } from "lucide-react";
import { getApiBase } from "../api";

export default function HistoryProofTab({
  assessments,
  loadingAssessments,
  metricsData,
  onRefreshAssessments,
  onLoadAssessment,
  onDeleteAssessment,
}) {
  const [lightboxUrl, setLightboxUrl] = useState(null);
  const apiBase = getApiBase();

  return (
    <section className="stack-lg">
      {/* Saved SQLite Assessment History */}
      <div className="card">
        <div className="card-header-row">
          <div>
            <h2>Saved Merchant Assessments (SQLite · `fincycle.db`)</h2>
            <p className="muted-sub">
              Persist live runs from the Dual Scorer, reload any snapshot back into the Scorer &amp; Simulator, or remove test entries.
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
                <th>Timestamp (UTC)</th>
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
                  <td>{new Date(item.created_at).toLocaleString()}</td>
                  <td><strong>{item.profile_label}</strong></td>
                  <td className="num"><strong>{item.formal_credit_readiness_pct}%</strong></td>
                  <td className="num">{item.sdg12_efficiency_score} / 100</td>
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
                  <td colSpan={8} className="empty-cell">
                    <Database size={16} style={{ verticalAlign: "middle", marginRight: 6 }} />
                    No saved assessments in SQLite yet. Go to <strong>Dual Scorer &amp; SHAP</strong> and click <strong>Save Snapshot</strong>.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Verified 80/20 Train/Test Proof & Calibration */}
      {metricsData && (
        <div className="card">
          <div className="card-header-row">
            <div>
              <h2>Verified 80/20 Train/Test Proof &amp; Calibration Diagnostics</h2>
              <p className="muted-sub">
                Held-out evaluation metrics generated directly by `train_fincycle.py` across 50,000 combined rows.
              </p>
            </div>
            <span className="pill pill-ok">
              <Award size={14} /> Champion: {metricsData.credit_model.champion_model} [{metricsData.credit_model.calibration_method}]
            </span>
          </div>

          <div className="grid-2" style={{ marginBottom: 18 }}>
            {/* Model A Proof */}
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
                <span>ROC-AUC: <strong>{metricsData.credit_model.roc_auc}</strong></span>
                <span>PR-AUC: <strong>{metricsData.credit_model.pr_auc}</strong></span>
                <span>F1: <strong>{metricsData.credit_model.f1_score}</strong></span>
                <span>Brier: <strong>{metricsData.credit_model.brier_score}</strong></span>
                <span>ECE: <strong>{metricsData.credit_model.ece}</strong></span>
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
                              <CheckCircle2 size={13} color="#059669" style={{ verticalAlign: "middle" }} />
                            )}
                          </td>
                          <td className="num">{vals.roc_auc}</td>
                          <td className="num">{vals.brier_score}</td>
                          <td className="num"><strong>{vals.ece}</strong></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Model B Proof */}
            <div className="sub-panel">
              <h3>Model B: SDG 12 Waste Regressor ({metricsData.sdg12_model.champion_model})</h3>
              <p className="muted-sub" style={{ marginBottom: 10 }}>
                {metricsData.sdg12_model.split} ({metricsData.sdg12_model.train_rows.toLocaleString()} train /{" "}
                {metricsData.sdg12_model.test_rows.toLocaleString()} test)
              </p>

              <div className="proof-pills">
                <span>R²: <strong>{metricsData.sdg12_model.r2_score}</strong></span>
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
                              <CheckCircle2 size={13} color="#059669" style={{ verticalAlign: "middle" }} />
                            )}
                          </td>
                          <td className="num">{vals.r2_score}</td>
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

          {/* 2x2 Diagnostic Graph Gallery with Lightbox */}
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

      {/* Lightbox Modal */}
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

import { useEffect, useState } from "react";
import { Download, Trash2, X, ZoomIn } from "lucide-react";
import { KpiCard } from "./ui";
import type { AssessmentItem, AssessmentsResponse, MetricsResponse } from "../types";

function fmtDate(iso: string): string {
  try {
    return new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
  } catch {
    return iso;
  }
}

function riskChip(tier: string): string {
  if (tier.startsWith("Low Risk")) return "bg-emerald-100 text-emerald-800";
  if (tier.startsWith("Moderate Risk")) return "bg-amber-100 text-amber-800";
  return "bg-red-100 text-red-800";
}

export function HistoryView({
  assessments,
  loadingHistory,
  onReloadHistory,
  onLoadIntoScorer,
  onDelete,
  metrics,
  apiBase,
}: {
  assessments: AssessmentsResponse | null;
  loadingHistory: boolean;
  onReloadHistory: () => void;
  onLoadIntoScorer: (item: AssessmentItem) => void;
  onDelete: (id: number) => void;
  metrics: MetricsResponse | null;
  apiBase: string;
}) {
  const [confirmId, setConfirmId] = useState<number | null>(null);
  const [lightbox, setLightbox] = useState<string | null>(null);

  useEffect(() => {
    if (!lightbox) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setLightbox(null);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightbox]);

  const cm = metrics?.credit_model;
  const sm = metrics?.sdg12_model;

  return (
    <section className="space-y-4 animate-fade-in">
      {/* Saved assessments */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-card">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-bold text-slate-900">
            Saved Assessments <span className="font-normal text-slate-400">(SQLite · {assessments?.count ?? 0} runs)</span>
          </h3>
          <button
            onClick={onReloadHistory}
            className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
          >
            Refresh
          </button>
        </div>
        <div className="thin-scroll overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50">
                {["Created", "Profile", "Credit Readiness", "SDG 12 Score", "Monthly Waste", "Runway", "Risk Tier", "Actions"].map((h) => (
                  <th key={h} className="whitespace-nowrap px-3 py-2.5 text-left text-[0.7rem] font-bold uppercase tracking-wide text-slate-500">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {(assessments?.items ?? []).map((item) => (
                <tr key={item.id} className="border-t border-slate-100 hover:bg-slate-50/70">
                  <td className="whitespace-nowrap px-3 py-2 text-slate-600">{fmtDate(item.created_at)}</td>
                  <td className="px-3 py-2 font-semibold text-slate-900">{item.profile_label}</td>
                  <td className="tnum px-3 py-2 text-slate-700">{Number(item.formal_credit_readiness_pct).toFixed(1)}%</td>
                  <td className="tnum px-3 py-2 text-slate-700">{Number(item.sdg12_efficiency_score).toFixed(1)} / 100</td>
                  <td className="tnum px-3 py-2 text-slate-700">{Number(item.predicted_monthly_waste).toLocaleString()}</td>
                  <td className="tnum px-3 py-2 text-slate-700">{item.result?.emergency_runway_months ?? "—"} mo</td>
                  <td className="px-3 py-2">
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${riskChip(item.risk_tier)}`}>{item.risk_tier}</span>
                  </td>
                  <td className="whitespace-nowrap px-3 py-2">
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => onLoadIntoScorer(item)}
                        className="rounded-lg border border-teal-500 px-2.5 py-1 text-xs font-semibold text-teal-800 hover:bg-teal-50"
                      >
                        Load into Scorer
                      </button>
                      {confirmId === item.id ? (
                        <>
                          <button
                            onClick={() => {
                              onDelete(item.id);
                              setConfirmId(null);
                            }}
                            className="rounded-lg bg-red-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-red-700"
                          >
                            Confirm delete
                          </button>
                          <button
                            onClick={() => setConfirmId(null)}
                            className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-500 hover:bg-slate-50"
                          >
                            Cancel
                          </button>
                        </>
                      ) : (
                        <button
                          onClick={() => setConfirmId(item.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-50"
                        >
                          <Trash2 className="h-3 w-3" /> Delete
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {!loadingHistory && (assessments?.items.length ?? 0) === 0 && (
                <tr>
                  <td colSpan={8} className="px-3 py-6 text-center text-slate-400">
                    No saved assessments yet — run &ldquo;Run &amp; Save to SQLite&rdquo; in the Dual Scorer.
                  </td>
                </tr>
              )}
              {loadingHistory && (
                <tr>
                  <td colSpan={8} className="px-3 py-6 text-center text-slate-400">
                    Loading saved assessments…
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Model proof */}
      {metrics && cm && sm && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-card">
          <h3 className="text-sm font-bold text-slate-900">Verified 80/20 Model Validation Proof</h3>

          <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-8">
            <KpiCard label="Accuracy" value={`${(cm.accuracy * 100).toFixed(2)}%`} accent="sky" />
            <KpiCard label="ROC-AUC" value={cm.roc_auc.toFixed(4)} accent="teal" />
            <KpiCard label="PR-AUC" value={cm.pr_auc.toFixed(4)} accent="teal" />
            <KpiCard label="F1" value={cm.f1_score.toFixed(4)} accent="slate" />
            <KpiCard label="Brier" value={cm.brier_score.toFixed(4)} accent="amber" />
            <KpiCard label="ECE" value={cm.ece.toFixed(4)} accent="amber" />
            <KpiCard label="Train Rows" value={cm.train_rows.toLocaleString()} accent="slate" />
            <KpiCard label="Test Rows" value={cm.test_rows.toLocaleString()} accent="slate" />
          </div>
          <p className="mt-2 text-xs text-slate-500">
            Model A: <strong>{cm.champion_model}</strong> with <strong>{cm.calibration_method}</strong> calibration · {cm.split} split. Model B (
            {sm.champion_model}): R² <strong className="tnum">{sm.r2_score}</strong> · MAE{" "}
            <strong className="tnum">{sm.mae.toLocaleString()}</strong> · RMSE <strong className="tnum">{sm.rmse.toLocaleString()}</strong> ·{" "}
            {sm.split} split.
          </p>

          {/* Benchmarks + calibration comparison */}
          <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
            {cm.benchmarks && <MiniTable title="Model A Benchmarks" rows={cm.benchmarks} highlight={cm.champion_model} />}
            {cm.calibration_comparison && (
              <MiniTable title="Calibration Comparison" rows={cm.calibration_comparison} highlight={cm.calibration_method} />
            )}
            {sm.benchmarks && <MiniTable title="Model B Benchmarks" rows={sm.benchmarks} highlight={sm.champion_model} />}
          </div>

          {/* Graph gallery 2x2 with lightbox */}
          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            {(metrics.graph_urls ?? []).map((url) => (
              <button
                key={url}
                onClick={() => setLightbox(url)}
                className="group relative overflow-hidden rounded-xl border border-slate-200 bg-white text-left"
              >
                <img src={`${apiBase}${url}`} alt={`Diagnostic ${url}`} className="w-full transition-transform group-hover:scale-[1.02]" loading="lazy" />
                <span className="absolute right-2 top-2 rounded-lg bg-slate-900/70 p-1.5 text-white opacity-0 transition-opacity group-hover:opacity-100">
                  <ZoomIn className="h-4 w-4" />
                </span>
              </button>
            ))}
          </div>

          <div className="mt-4 rounded-lg border-l-4 border-sky-500 bg-slate-50 px-4 py-3 text-xs leading-relaxed text-slate-600">
            <strong>Transparency notes:</strong>
            <ul className="mt-1 list-inside list-disc">
              {metrics.transparency_notes.map((n) => (
                <li key={n}>{n}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* Lightbox */}
      {lightbox && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-6"
          onClick={() => setLightbox(null)}
          role="dialog"
          aria-modal="true"
        >
          <div className="relative max-h-full max-w-5xl overflow-auto rounded-2xl bg-white p-3 animate-pop-in" onClick={(e) => e.stopPropagation()}>
            <img src={`${apiBase}${lightbox}`} alt={`Diagnostic ${lightbox}`} className="max-h-[80vh] w-full object-contain" />
            <div className="mt-2 flex items-center justify-between px-1 pb-1">
              <a
                href={`${apiBase}${lightbox}`}
                download
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5" /> Download PNG
              </a>
              <button onClick={() => setLightbox(null)} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100" aria-label="Close">
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

function MiniTable({ title, rows, highlight }: { title: string; rows: Record<string, Record<string, number>>; highlight: string }) {
  const names = Object.keys(rows);
  const metricKeys = names.length ? Object.keys(rows[names[0]]) : [];
  return (
    <div className="rounded-lg border border-slate-200">
      <div className="border-b border-slate-100 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700">{title}</div>
      <div className="thin-scroll overflow-x-auto">
        <table className="tnum w-full border-collapse text-xs">
          <thead>
            <tr>
              <th className="px-2.5 py-1.5 text-left font-bold uppercase tracking-wide text-slate-400">Model</th>
              {metricKeys.map((k) => (
                <th key={k} className="px-2.5 py-1.5 text-right font-bold uppercase tracking-wide text-slate-400">
                  {k.replace(/_/g, " ")}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {names.map((n) => (
              <tr key={n} className={`border-t border-slate-100 ${n === highlight ? "bg-teal-50 font-semibold" : ""}`}>
                <td className="whitespace-nowrap px-2.5 py-1.5 text-slate-800">
                  {n}
                  {n === highlight && <span className="ml-1 text-[0.65rem] font-bold text-teal-700">★</span>}
                </td>
                {metricKeys.map((k) => (
                  <td key={k} className="px-2.5 py-1.5 text-right text-slate-600">
                    {typeof rows[n][k] === "number" ? rows[n][k].toLocaleString(undefined, { maximumFractionDigits: 4 }) : "—"}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

import { useEffect, useState } from "react";
import { SLIDER_DEBOUNCE_MS } from "../constants";
import type { CreditInput, ConsumptionInput, SimulateResponse } from "../types";
import { KpiCard, PathwayBanner, SimBadge } from "./ui";

export function SimulatorView({
  creditForm,
  consumptionForm,
  presets,
  activePreset,
  onPreset,
  wasteCutPct,
  setWasteCutPct,
  stabilizationPct,
  setStabilizationPct,
  horizonMonths,
  setHorizonMonths,
  simResult,
  simulating,
  onSimulate,
}: {
  creditForm: CreditInput;
  consumptionForm: ConsumptionInput;
  presets: Record<string, { label: string }>;
  activePreset: string;
  onPreset: (key: string) => void;
  wasteCutPct: number;
  setWasteCutPct: (v: number) => void;
  stabilizationPct: number;
  setStabilizationPct: (v: number) => void;
  horizonMonths: number;
  setHorizonMonths: (v: number) => void;
  simResult: SimulateResponse | null;
  simulating: boolean;
  onSimulate: (cut: number, stab: number, months: number) => void;
}) {
  // Debounce: push the values to the parent ~250ms after the last slider move.
  const [pending, setPending] = useState<{ cut: number; stab: number; months: number } | null>(null);

  useEffect(() => {
    if (!pending) return;
    const t = setTimeout(() => {
      onSimulate(pending.cut, pending.stab, pending.months);
      setPending(null);
    }, SLIDER_DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [pending, onSimulate]);

  function update(setter: (v: number) => void, key: "cut" | "stab" | "months", v: number) {
    setter(v);
    const cut = key === "cut" ? v : wasteCutPct;
    const stab = key === "stab" ? v : stabilizationPct;
    const months = key === "months" ? v : horizonMonths;
    setPending({ cut, stab, months });
  }

  const after = simResult?.simulated_outcome;
  const base = simResult?.baseline;

  return (
    <section className="space-y-4 animate-fade-in">
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-bold text-slate-900">Waste-Linked Credit &amp; Resilience Simulator</h3>
          <SimBadge />
        </div>
        <p className="mt-1 text-xs text-slate-500">
          Uses the active credit &amp; consumption profile from the Dual Scorer ({presets[activePreset]?.label ?? "Custom"}). Switch preset to re-base.
        </p>

        <div className="mt-4 flex flex-wrap gap-2">
          {Object.entries(presets).map(([key, p]) => (
            <button
              key={key}
              onClick={() => onPreset(key)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                activePreset === key
                  ? "border-teal-600 bg-teal-50 text-teal-900 ring-1 ring-teal-300"
                  : "border-slate-200 bg-slate-50 text-slate-600 hover:border-teal-400"
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
          {(
            [
              { label: "SDG 12 Waste Reduction", val: wasteCutPct, set: setWasteCutPct, key: "cut" as const, min: 0, max: 90, suffix: "%" },
              { label: "Cash-Flow Stabilization", val: stabilizationPct, set: setStabilizationPct, key: "stab" as const, min: 0, max: 100, suffix: "%" },
              { label: "Savings Horizon", val: horizonMonths, set: setHorizonMonths, key: "months" as const, min: 1, max: 12, suffix: " mo" },
            ] as const
          ).map((s) => (
            <div key={s.key} className="rounded-lg border border-slate-200 bg-slate-50 p-4">
              <div className="tnum flex items-baseline justify-between">
                <span className="text-xs font-semibold text-slate-500">{s.label}</span>
                <span className="text-lg font-bold text-teal-800">
                  {s.val}
                  {s.suffix}
                </span>
              </div>
              <input
                type="range"
                min={s.min}
                max={s.max}
                value={s.val}
                onChange={(e) => update(s.set, s.key, Number(e.target.value))}
                className="mt-2 w-full accent-teal-700"
                aria-label={s.label}
              />
            </div>
          ))}
        </div>
        {simulating && <div className="mt-3 text-xs font-semibold text-sky-700">Simulating…</div>}
      </div>

      {simResult && base && after && (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <DeltaCard
              label="Credit Readiness"
              before={`${base.formal_credit_readiness_pct}%`}
              after={`${after.credit_readiness_pct}%`}
              delta={`+${after.credit_uplift_pts} pts`}
            />
            <DeltaCard
              label="Emergency Runway"
              before={`${base.emergency_runway_months} mo`}
              after={`${after.emergency_runway_months} mo`}
              delta={`+${after.runway_gain_months} mo`}
            />
            <DeltaCard
              label="SDG 12 Efficiency"
              before={`${base.sdg12_efficiency_score} / 100`}
              after={`${after.sdg12_efficiency_score} / 100`}
              delta={`+${(after.sdg12_efficiency_score - base.sdg12_efficiency_score).toFixed(1)} pts`}
            />
            <DeltaCard
              label="Annual Waste Avoided"
              before="—"
              after={after.annual_waste_avoided.toLocaleString()}
              delta={`${after.monthly_waste_avoided.toLocaleString()} / mo`}
            />
          </div>

          <PathwayBanner riskTier={after.risk_tier} pathway={after.recommended_pathway} simulated />

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-card">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">Low / Base / High Scenario Comparison</h3>
              <SimBadge />
            </div>
            <div className="thin-scroll overflow-x-auto">
              <table className="tnum w-full border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-50">
                    {["Scenario", "Waste Cut", "Horizon", "Credit Readiness", "Credit Uplift", "Emergency Runway", "Annual Waste Avoided", "SDG 12 Score"].map(
                      (h) => (
                        <th key={h} className="whitespace-nowrap px-3 py-2.5 text-left text-[0.7rem] font-bold uppercase tracking-wide text-slate-500">
                          {h}
                        </th>
                      )
                    )}
                  </tr>
                </thead>
                <tbody>
                  {(["low", "base", "high"] as const).map((tier) => {
                    const r = simResult.kpi_ranges[tier];
                    return (
                      <tr key={tier} className="border-t border-slate-100">
                        <td className="px-3 py-2 font-semibold capitalize text-slate-900">{tier}</td>
                        <td className="px-3 py-2 text-slate-700">{r.waste_cut_pct}%</td>
                        <td className="px-3 py-2 text-slate-700">{r.horizon_months} mo</td>
                        <td className="px-3 py-2 text-slate-700">{r.credit_readiness_pct}%</td>
                        <td className="px-3 py-2 font-semibold text-emerald-700">+{r.credit_uplift_pts} pts</td>
                        <td className="px-3 py-2 text-slate-700">
                          {r.emergency_runway_months} mo (+{r.runway_gain_months})
                        </td>
                        <td className="px-3 py-2 text-slate-700">{r.annual_waste_avoided.toLocaleString()}</td>
                        <td className="px-3 py-2 text-slate-700">{r.sdg12_efficiency_score} / 100</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="mt-4 rounded-lg border-l-4 border-amber-500 bg-amber-50 px-4 py-3">
              <div className="text-xs font-bold uppercase tracking-wide text-amber-800">Simulated — Stated Assumptions</div>
              <ul className="mt-1.5 list-inside list-disc text-xs leading-relaxed text-amber-900">
                {simResult.assumptions.map((a) => (
                  <li key={a}>{a}</li>
                ))}
              </ul>
            </div>
          </div>
        </>
      )}
    </section>
  );
}

function DeltaCard({ label, before, after, delta }: { label: string; before: string; after: string; delta: string }) {
  return (
    <div className="relative rounded-xl border border-slate-200 bg-white p-4 shadow-card">
      <div className="absolute right-3 top-3">
        <SimBadge />
      </div>
      <div className="text-[0.72rem] font-semibold uppercase tracking-wide text-slate-500">{label}</div>
      <div className="tnum mt-1 flex items-baseline gap-2">
        <span className="text-base text-slate-400 line-through decoration-slate-300">{before}</span>
        <span className="text-2xl font-bold text-teal-700">{after}</span>
      </div>
      <div className="tnum mt-0.5 text-xs font-bold text-emerald-700">{delta}</div>
    </div>
  );
}

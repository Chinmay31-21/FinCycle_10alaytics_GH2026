import { useState } from "react";
import {
  Bar,
  BarChart,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ChevronDown, ChevronRight, Play, Save } from "lucide-react";
import { KpiCard, PathwayBanner, RadialGauge } from "./ui";
import type {
  PresetsResponse,
  ScoreResponse,
  CreditInput,
  ConsumptionInput,
} from "../types";

const CREDIT_NUMERIC_FIELDS: { key: string; label: string; step?: string }[] = [
  { key: "Monthly_Income", label: "Monthly Income" },
  { key: "Credit_Score", label: "Credit Score (300–850)" },
  { key: "Debt_To_Income_Ratio", label: "Debt-to-Income Ratio (%)", step: "0.5" },
  { key: "Late_Payments_Last_2_Years", label: "Late Payments (Last 2 Yrs)" },
  { key: "Loan_Amount", label: "Requested Loan Amount" },
  { key: "Loan_Term_Months", label: "Loan Term (Months)" },
  { key: "Savings_Balance", label: "Savings Balance" },
  { key: "Checking_Balance", label: "Checking Balance" },
];

const CREDIT_SELECT_FIELDS = ["Employment_Status", "Loan_Purpose", "Collateral", "Co_Applicant", "Previous_Loan_Status"];

const CREDIT_SELECT_LABELS: Record<string, string> = {
  Employment_Status: "Employment Status",
  Loan_Purpose: "Loan Purpose",
  Collateral: "Collateral",
  Co_Applicant: "Co-Applicant",
  Previous_Loan_Status: "Previous Loan Status",
};

const CONSUMPTION_NUMERIC_FIELDS: { key: string; label: string }[] = [
  { key: "Income", label: "Monthly Income" },
  { key: "Age", label: "Age" },
  { key: "Dependents", label: "Dependents" },
  { key: "Rent", label: "Rent" },
  { key: "Loan_Repayment", label: "Loan Repayment" },
  { key: "Insurance", label: "Insurance" },
  { key: "Groceries", label: "Groceries & Perishables" },
  { key: "Transport", label: "Transport & Logistics" },
  { key: "Eating_Out", label: "Eating Out" },
  { key: "Entertainment", label: "Entertainment" },
  { key: "Utilities", label: "Utilities & Energy" },
  { key: "Healthcare", label: "Healthcare" },
  { key: "Education", label: "Education" },
  { key: "Miscellaneous", label: "Miscellaneous" },
];

const CONSUMPTION_SELECT_FIELDS = ["Occupation", "City_Tier"];

const CONSUMPTION_SELECT_LABELS: Record<string, string> = {
  Occupation: "Occupation",
  City_Tier: "City Tier",
};

function Section({ title, children, defaultOpen = true }: { title: string; children: React.ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="rounded-xl border border-slate-200 bg-white shadow-card">
      <button
        onClick={() => setOpen(!open)}
        className="flex w-full items-center justify-between px-4 py-3 text-left text-sm font-bold text-slate-900"
      >
        {title}
        {open ? <ChevronDown className="h-4 w-4 text-slate-400" /> : <ChevronRight className="h-4 w-4 text-slate-400" />}
      </button>
      {open && <div className="border-t border-slate-100 p-4">{children}</div>}
    </div>
  );
}

function NumberField({
  label,
  value,
  min,
  max,
  step,
  onChange,
}: {
  label: string;
  value: string | number;
  min?: number;
  max?: number;
  step?: string;
  onChange: (v: number) => void;
}) {
  return (
    <label className="flex flex-col gap-1 text-xs font-semibold text-slate-500">
      {label}
      <input
        type="number"
        className="tnum rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-sm font-medium text-slate-900"
        value={String(value ?? "")}
        min={min}
        max={max}
        step={step}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </label>
  );
}

function SelectField({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string | number;
  options: string[];
  onChange: (v: string) => void;
}) {
  return (
    <label className="flex flex-col gap-1 text-xs font-semibold text-slate-500">
      {label}
      <select
        className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-sm font-medium text-slate-900"
        value={String(value ?? "")}
        onChange={(e) => onChange(e.target.value)}
      >
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
    </label>
  );
}

export function ScorerView({
  presets,
  activePreset,
  onPreset,
  creditForm,
  consumptionForm,
  setCreditField,
  setConsumptionField,
  scoreResult,
  scoring,
  onRun,
  onSave,
  profileLabel,
  setProfileLabel,
  presetsResponse,
}: {
  presets: Record<string, { label: string; summary?: string; description?: string }>;
  activePreset: string;
  onPreset: (key: string) => void;
  creditForm: CreditInput;
  consumptionForm: ConsumptionInput;
  setCreditField: (key: string, value: number | string) => void;
  setConsumptionField: (key: string, value: number | string) => void;
  scoreResult: ScoreResponse | null;
  scoring: boolean;
  onRun: () => void;
  onSave: () => void;
  profileLabel: string;
  setProfileLabel: (v: string) => void;
  presetsResponse: PresetsResponse | null;
}) {
  const [inputTab, setInputTab] = useState<"credit" | "consumption">("credit");
  const [savedNote, setSavedNote] = useState("");

  const creditOpts = presetsResponse?.credit_options ?? {};
  const sdg12Opts = presetsResponse?.sdg12_options ?? {};
  const creditBounds = presetsResponse?.credit_bounds ?? {};
  const sdg12Bounds = presetsResponse?.sdg12_bounds ?? {};

  async function handleSave() {
    await onSave();
    setSavedNote("Saved to SQLite history.");
    setTimeout(() => setSavedNote(""), 3500);
  }

  const shapData = (scoreResult?.shap_drivers ?? []).map((d) => ({
    name: `${d.label} (${d.value})`,
    impact: d.shap_impact,
    value: d.value,
    direction: d.direction,
  }));
  const wasteData = (scoreResult?.category_waste_breakdown ?? []).map((c) => ({
    name: c.category,
    waste: c.estimated_monthly_waste,
    share: c.share_pct,
  }));

  return (
    <section className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] animate-fade-in">
      {/* LEFT: presets + inputs */}
      <div className="space-y-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-card">
          <h3 className="mb-3 text-sm font-bold text-slate-900">Quick-Load Merchant Presets</h3>
          <div className="grid gap-2">
            {Object.entries(presets).map(([key, p]) => (
              <button
                key={key}
                onClick={() => onPreset(key)}
                className={`rounded-lg border px-3 py-2.5 text-left transition-colors ${
                  activePreset === key
                    ? "border-teal-600 bg-teal-50 ring-1 ring-teal-300"
                    : "border-slate-200 bg-slate-50 hover:border-teal-400"
                }`}
              >
                <div className={`text-sm font-bold ${activePreset === key ? "text-teal-900" : "text-slate-800"}`}>{p.label}</div>
                <div className="text-xs text-slate-500">{p.summary ?? p.description}</div>
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white shadow-card">
          <div className="flex border-b border-slate-100">
            {(["credit", "consumption"] as const).map((t) => (
              <button
                key={t}
                onClick={() => setInputTab(t)}
                className={`flex-1 px-4 py-2.5 text-sm font-semibold transition-colors ${
                  inputTab === t ? "border-b-2 border-teal-600 text-teal-800" : "text-slate-500 hover:text-slate-700"
                }`}
              >
                {t === "credit" ? "Credit & Cash-Flow" : "Consumption & SDG 12"}
              </button>
            ))}
          </div>

          <div className="p-4">
            {inputTab === "credit" ? (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  {CREDIT_NUMERIC_FIELDS.map((f) => {
                    const b = creditBounds[f.key];
                    return (
                      <NumberField
                        key={f.key}
                        label={f.label}
                        value={creditForm[f.key] ?? ""}
                        min={b?.min}
                        max={b?.max}
                        step={f.step}
                        onChange={(v) => setCreditField(f.key, v)}
                      />
                    );
                  })}
                </div>
                <div className="grid grid-cols-2 gap-3">
                  {CREDIT_SELECT_FIELDS.map((key) => (
                    <SelectField
                      key={key}
                      label={CREDIT_SELECT_LABELS[key]}
                      value={creditForm[key] ?? ""}
                      options={creditOpts[key] ?? []}
                      onChange={(v) => setCreditField(key, v)}
                    />
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  {CONSUMPTION_NUMERIC_FIELDS.map((f) => {
                    const b = sdg12Bounds[f.key];
                    return (
                      <NumberField
                        key={f.key}
                        label={f.label}
                        value={consumptionForm[f.key] ?? ""}
                        min={b?.min}
                        max={b?.max}
                        onChange={(v) => setConsumptionField(f.key, v)}
                      />
                    );
                  })}
                </div>
                <div className="grid grid-cols-2 gap-3">
                  {CONSUMPTION_SELECT_FIELDS.map((key) => (
                    <SelectField
                      key={key}
                      label={CONSUMPTION_SELECT_LABELS[key]}
                      value={consumptionForm[key] ?? ""}
                      options={sdg12Opts[key] ?? []}
                      onChange={(v) => setConsumptionField(key, v)}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-card">
          <label className="flex flex-col gap-1 text-xs font-semibold text-slate-500">
            Profile Label (optional, saved with history)
            <input
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-sm font-medium text-slate-900"
              value={profileLabel}
              placeholder="e.g. Borderline Informal Trader"
              onChange={(e) => setProfileLabel(e.target.value)}
            />
          </label>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              onClick={onRun}
              disabled={scoring}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
            >
              <Play className="h-4 w-4" /> {scoring ? "Scoring…" : "Run Dual Score"}
            </button>
            <button
              onClick={handleSave}
              disabled={scoring}
              className="inline-flex items-center gap-1.5 rounded-lg border border-teal-600 px-4 py-2 text-sm font-semibold text-teal-800 hover:bg-teal-50 disabled:opacity-50"
            >
              <Save className="h-4 w-4" /> Run &amp; Save to SQLite
            </button>
          </div>
          {savedNote && <div className="mt-2 text-xs font-semibold text-emerald-700">{savedNote}</div>}
        </div>
      </div>

      {/* RIGHT: results dashboard */}
      <div className="space-y-4">
        {!scoreResult ? (
          <div className="flex h-full min-h-64 items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white/60 text-sm text-slate-400">
            Run the dual scorer to see live results.
          </div>
        ) : (
          <>
            <PathwayBanner riskTier={scoreResult.risk_tier} pathway={scoreResult.recommended_pathway} />

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <RadialGauge
                title="Formal Credit Readiness"
                subtitle="Isotonic-Calibrated Approval Probability"
                value={scoreResult.formal_credit_readiness_pct}
                unit="%"
              />
              <RadialGauge
                title="SDG 12 Resource Efficiency"
                subtitle="Waste-efficiency score out of 100"
                value={scoreResult.sdg12_efficiency_score}
                unit=" / 100"
              />
            </div>

            <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
              <KpiCard
                label="Monthly Waste Savings"
                value={scoreResult.predicted_monthly_waste_savings.toLocaleString()}
                sub="predicted recoverable / mo"
                accent="teal"
              />
              <KpiCard
                label="Annual Waste Savings"
                value={scoreResult.predicted_annual_waste_savings.toLocaleString()}
                sub="× 12 months"
                accent="teal"
              />
              <KpiCard
                label="Emergency Runway"
                value={`${scoreResult.emergency_runway_months} mo`}
                sub="cash buffer coverage"
                accent="sky"
              />
              <KpiCard
                label="Expense Ratio"
                value={`${scoreResult.expense_to_income_pct}%`}
                sub={`waste = ${scoreResult.waste_pct_of_income}% of income`}
                accent="amber"
              />
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-card">
              <h3 className="text-sm font-bold text-slate-900">TreeSHAP Feature Attribution (log-odds)</h3>
              <p className="mb-2 text-xs text-slate-500">
                Emerald bars push formal credit readiness up; crimson bars are stress drivers. Hover for exact impact.
              </p>
              <div className="h-80 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={shapData} layout="vertical" margin={{ top: 4, right: 24, left: 8, bottom: 4 }}>
                    <XAxis type="number" tick={{ fontSize: 11, fill: "#475569" }} />
                    <YAxis
                      type="category"
                      dataKey="name"
                      width={190}
                      tick={{ fontSize: 10, fill: "#475569" }}
                    />
                    <Tooltip
                      formatter={(v: number | string) => [`${Number(v).toFixed(4)} log-odds`, "SHAP impact"]}
                      labelFormatter={(_, payload) => {
                        const p = payload?.[0]?.payload as { name: string; value: string | number } | undefined;
                        return p ? `Feature value: ${p.value}` : "";
                      }}
                      contentStyle={{ borderRadius: 10, border: "1px solid #e2e8f0", fontSize: 12 }}
                    />
                    <Bar dataKey="impact" radius={[0, 3, 3, 0]}>
                      {shapData.map((d, i) => (
                        <Cell key={i} fill={d.direction === "positive" ? "#10b981" : "#dc2626"} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-card">
              <h3 className="text-sm font-bold text-slate-900">SDG 12 Recoverable Waste by Category</h3>
              <p className="mb-2 text-xs text-slate-500">Estimated monthly waste per category (share of total).</p>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={wasteData} layout="vertical" margin={{ top: 4, right: 24, left: 8, bottom: 4 }}>
                    <XAxis type="number" tick={{ fontSize: 11, fill: "#475569" }} />
                    <YAxis type="category" dataKey="name" width={190} tick={{ fontSize: 10, fill: "#475569" }} />
                    <Tooltip
                      formatter={(v: number | string, __, item) => {
                        const p = item as unknown as { payload?: { share: number } };
                        return [`${Number(v).toLocaleString()} / mo (${p.payload?.share ?? "?"}%)`, "Est. waste"];
                      }}
                      contentStyle={{ borderRadius: 10, border: "1px solid #e2e8f0", fontSize: 12 }}
                    />
                    <Bar dataKey="waste" fill="#0284c7" radius={[0, 3, 3, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </>
        )}
      </div>
    </section>
  );
}

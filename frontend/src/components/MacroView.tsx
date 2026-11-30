import { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ArrowDown, ArrowUp, ArrowUpDown, Search } from "lucide-react";
import { KpiCard } from "./ui";
import type { MacroResponse, MacroRow } from "../types";

type SortKey = keyof MacroRow;
const NUM_COLS: SortKey[] = [
  "has_account_pct",
  "borrowed_formal_pct",
  "informal_credit_gap_pct",
  "inflation_cpi_pct",
  "lending_rate_pct",
  "cash_flow_credit_readiness_index",
];

const COLUMNS: { key: SortKey; label: string; render: (r: MacroRow) => string }[] = [
  { key: "economy", label: "Economy", render: (r) => r.economy },
  { key: "region", label: "Region", render: (r) => r.region },
  { key: "income_group", label: "Income Group", render: (r) => r.income_group },
  { key: "has_account_pct", label: "Account %", render: (r) => `${r.has_account_pct}%` },
  { key: "borrowed_formal_pct", label: "Formal Borrow %", render: (r) => `${r.borrowed_formal_pct}%` },
  { key: "informal_credit_gap_pct", label: "Informal Gap", render: (r) => `${r.informal_credit_gap_pct} pts` },
  { key: "inflation_cpi_pct", label: "CPI Infl. %", render: (r) => `${r.inflation_cpi_pct}%` },
  { key: "lending_rate_pct", label: "Lending %", render: (r) => `${r.lending_rate_pct}%` },
  { key: "cash_flow_credit_readiness_index", label: "CF Readiness Idx", render: (r) => r.cash_flow_credit_readiness_index.toFixed(1) },
];

export function MacroView({
  macro,
  offline,
  region,
  incomeGroup,
  onRegionChange,
  onIncomeChange,
}: {
  macro: MacroResponse | null;
  offline: boolean;
  region: string;
  incomeGroup: string;
  onRegionChange: (v: string) => void;
  onIncomeChange: (v: string) => void;
}) {
  const [search, setSearch] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("cash_flow_credit_readiness_index");
  const [sortAsc, setSortAsc] = useState(false);

  const lmy = macro?.benchmarks.find((b) => b.iso3 === "LMY");

  const rows = useMemo(() => {
    if (!macro) return [];
    const q = search.trim().toLowerCase();
    const filtered = q ? macro.rows.filter((r) => r.economy.toLowerCase().includes(q)) : macro.rows;
    return [...filtered].sort((a, b) => {
      const va = a[sortKey];
      const vb = b[sortKey];
      if (typeof va === "number" && typeof vb === "number") return sortAsc ? va - vb : vb - va;
      return sortAsc ? String(va).localeCompare(String(vb)) : String(vb).localeCompare(String(va));
    });
  }, [macro, search, sortKey, sortAsc]);

  const chartData = useMemo(
    () =>
      rows.slice(0, 12).map((r) => ({
        economy: r.economy,
        Formal: r.borrowed_formal_pct,
        Any: r.borrowed_any_pct,
        Digital: r.digital_payment_pct,
      })),
    [rows]
  );

  function toggleSort(key: SortKey) {
    if (key === sortKey) setSortAsc(!sortAsc);
    else {
      setSortKey(key);
      setSortAsc(NUM_COLS.includes(key) ? false : true);
    }
  }

  if (offline || !macro) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 shadow-card">
        Macro data will appear once the backend connection is restored.
      </div>
    );
  }

  return (
    <section className="space-y-4 animate-fade-in">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Formal vs. Any Borrowing"
          value={lmy ? `${lmy.borrowed_formal_pct}% vs ${lmy.borrowed_any_pct}%` : "—"}
          sub={lmy ? `Informal gap: ${lmy.informal_credit_gap_pct} pts` : undefined}
          accent="teal"
        />
        <KpiCard
          label="Digital Payment Trail"
          value={lmy ? `${lmy.digital_payment_pct}%` : "—"}
          sub={lmy ? `${lmy.digital_merchant_payment_pct}% pay digital merchants` : undefined}
          accent="sky"
        />
        <KpiCard
          label="Emergency Resilience"
          value={lmy ? `${lmy.emergency_resilience_pct}%` : "—"}
          sub={lmy ? `${lmy.two_month_buffer_pct}% hold a 2+ month buffer` : undefined}
          accent="amber"
        />
        <KpiCard
          label="Mobile Phone Reach"
          value={lmy ? `${lmy.owns_mobile_phone_pct}%` : "—"}
          sub={lmy ? `${lmy.internet_use_pct}% use the internet` : undefined}
          accent="slate"
        />
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-card">
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <h3 className="text-sm font-bold text-slate-900">Filter Global Findex 2025 &amp; IMF Context</h3>
          <select
            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-700"
            value={region}
            onChange={(e) => onRegionChange(e.target.value)}
            aria-label="Region filter"
          >
            <option value="All">All Regions</option>
            {macro.regions.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
          <select
            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-700"
            value={incomeGroup}
            onChange={(e) => onIncomeChange(e.target.value)}
            aria-label="Income group filter"
          >
            <option value="All">All Income Groups</option>
            {macro.income_groups.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search economy…"
              className="w-52 rounded-lg border border-slate-200 bg-slate-50 py-2 pl-8 pr-3 text-sm text-slate-700 placeholder:text-slate-400"
            />
          </div>
          <span className="tnum rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-800 ring-1 ring-teal-200">
            {rows.length} economies shown
          </span>
        </div>

        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 8, right: 8, left: -12, bottom: 40 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="economy" angle={-32} textAnchor="end" interval={0} height={56} tick={{ fontSize: 11, fill: "#475569" }} />
              <YAxis tick={{ fontSize: 11, fill: "#475569" }} unit="%" />
              <Tooltip
                contentStyle={{ borderRadius: 10, border: "1px solid #e2e8f0", fontSize: 12 }}
                formatter={(v: number | string) => `${v}%`}
              />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="Formal" fill="#0f766e" radius={[3, 3, 0, 0]} />
              <Bar dataKey="Any" fill="#94a3b8" radius={[3, 3, 0, 0]} />
              <Bar dataKey="Digital" fill="#0284c7" radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="thin-scroll mt-4 max-h-96 overflow-auto rounded-lg border border-slate-200">
          <table className="w-full border-collapse text-sm">
            <thead className="sticky top-0 z-10">
              <tr>
                {COLUMNS.map((c) => (
                  <th
                    key={String(c.key)}
                    onClick={() => toggleSort(c.key)}
                    className="cursor-pointer select-none whitespace-nowrap bg-slate-50 px-3 py-2.5 text-left text-[0.7rem] font-bold uppercase tracking-wide text-slate-500 hover:text-teal-700"
                  >
                    <span className="inline-flex items-center gap-1">
                      {c.label}
                      {sortKey === c.key ? (
                        sortAsc ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />
                      ) : (
                        <ArrowUpDown className="h-3 w-3 text-slate-300" />
                      )}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.iso3} className="border-t border-slate-100 hover:bg-slate-50/70">
                  {COLUMNS.map((c) => (
                    <td key={String(c.key)} className="tnum whitespace-nowrap px-3 py-2 text-slate-700">
                      {c.key === "economy" ? <span className="font-semibold text-slate-900">{r.economy}</span> : c.render(r)}
                    </td>
                  ))}
                </tr>
              ))}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={COLUMNS.length} className="px-3 py-6 text-center text-slate-400">
                    No economies match the current filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="mt-4 rounded-lg border-l-4 border-sky-500 bg-slate-50 px-4 py-3 text-xs leading-relaxed text-slate-600">
          <strong>Layer separation:</strong> Global Findex 2025 survey benchmarks (World Bank) + IMF/WDI CPI &amp; lending rates provide macro context and
          are kept strictly separate from the transaction-level ML training data.
        </div>
      </div>
    </section>
  );
}

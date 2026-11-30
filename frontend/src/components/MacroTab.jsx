import React, { useMemo, useState } from "react";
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
import { Globe2, Landmark, Search, ShieldCheck, Smartphone, Wifi } from "lucide-react";

export default function MacroTab({
  macroData,
  regionFilter,
  incomeFilter,
  onRegionChange,
  onIncomeChange,
}) {
  const [searchQuery, setSearchQuery] = useState("");
  const [sortField, setSortField] = useState("cash_flow_credit_readiness_index");
  const [sortAsc, setSortAsc] = useState(false);

  const lmicBench = macroData.benchmarks?.find((b) => b.iso3 === "LMY");
  const worldBench = macroData.benchmarks?.find((b) => b.iso3 === "WLD");

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = (macroData.rows || []).filter((r) => {
      if (!q) return true;
      return (
        r.economy.toLowerCase().includes(q) ||
        r.region.toLowerCase().includes(q) ||
        r.iso3.toLowerCase().includes(q)
      );
    });
    return [...list].sort((a, b) => {
      const av = a[sortField];
      const bv = b[sortField];
      if (typeof av === "string" || typeof bv === "string") {
        return sortAsc
          ? String(av).localeCompare(String(bv))
          : String(bv).localeCompare(String(av));
      }
      return sortAsc ? Number(av) - Number(bv) : Number(bv) - Number(av);
    });
  }, [macroData.rows, searchQuery, sortField, sortAsc]);

  const chartData = useMemo(
    () =>
      filteredRows.slice(0, 10).map((r) => ({
        name: r.iso3,
        economy: r.economy,
        Formal: r.borrowed_formal_pct,
        TotalBorrowing: r.borrowed_any_pct,
        DigitalPay: r.digital_payment_pct,
        ReadinessIdx: r.cash_flow_credit_readiness_index,
      })),
    [filteredRows]
  );

  const toggleSort = (field) => {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      setSortAsc(false);
    }
  };

  return (
    <section className="stack-lg">
      {/* 4 LMIC Benchmark KPI Cards */}
      <div className="grid-4">
        <div className="kpi-card">
          <div className="kpi-head">
            <span className="kpi-label">LMIC Formal vs. Any Borrowing</span>
            <span className="kpi-icon kpi-icon-red"><Landmark size={16} /></span>
          </div>
          <div className="kpi-value">
            {lmicBench ? `${lmicBench.borrowed_formal_pct}% vs ${lmicBench.borrowed_any_pct}%` : "24% vs 59%"}
          </div>
          <div className="kpi-sub">
            Informal credit gap:{" "}
            <strong style={{ color: "#f87171" }}>
              {lmicBench ? `${lmicBench.informal_credit_gap_pct} pts` : "35 pts"}
            </strong>{" "}
            (Global Findex 2025)
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-head">
            <span className="kpi-label">Digital Payment Trail (LMIC)</span>
            <span className="kpi-icon kpi-icon-blue"><Wifi size={16} /></span>
          </div>
          <div className="kpi-value" style={{ color: "#38bdf8" }}>
            {lmicBench ? `${lmicBench.digital_payment_pct}%` : "62%"}
          </div>
          <div className="kpi-sub">
            {lmicBench ? `${lmicBench.digital_merchant_payment_pct}%` : "44%"} digital merchant payments
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-head">
            <span className="kpi-label">Emergency Resilience (LMIC)</span>
            <span className="kpi-icon kpi-icon-green"><ShieldCheck size={16} /></span>
          </div>
          <div className="kpi-value" style={{ color: "#34d399" }}>
            {lmicBench ? `${lmicBench.emergency_resilience_pct}%` : "56%"}
          </div>
          <div className="kpi-sub">
            {lmicBench ? `~${lmicBench.two_month_buffer_pct}%` : "~51%"} cover 2+ months expenses
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-head">
            <span className="kpi-label">Mobile Phone Reach (LMIC)</span>
            <span className="kpi-icon kpi-icon-orange"><Smartphone size={16} /></span>
          </div>
          <div className="kpi-value" style={{ color: "#fb923c" }}>
            {lmicBench ? `${lmicBench.owns_mobile_phone_pct}%` : "84%"}
          </div>
          <div className="kpi-sub">
            World: {worldBench ? `${worldBench.owns_mobile_phone_pct}%` : "86%"} ·{" "}
            {lmicBench ? `${lmicBench.phone_password_pct}%` : "60%"} secured
          </div>
        </div>
      </div>

      {/* Filters + Live Recharts */}
      <div className="card card-glow-blue">
        <div className="card-header-row">
          <div>
            <h2>Global Findex 2025 &amp; IMF Macro Explorer</h2>
            <p className="muted-sub">
              2024 World Bank Global Findex micro-finance benchmarks paired with IMF CPI inflation &amp; lending rates.
            </p>
          </div>
          <span className="pill pill-ok">
            <Globe2 size={14} /> {filteredRows.length} of {macroData.count} economies
          </span>
        </div>

        <div className="controls-bar">
          <div className="search-box">
            <Search size={15} className="search-icon" />
            <input
              type="text"
              placeholder="Search economy, ISO3, or region..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <select
            aria-label="Filter by Region"
            value={regionFilter}
            onChange={(e) => onRegionChange(e.target.value)}
          >
            <option value="All">All Regions</option>
            {(macroData.regions || []).map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by Income Group"
            value={incomeFilter}
            onChange={(e) => onIncomeChange(e.target.value)}
          >
            <option value="All">All Income Groups</option>
            {(macroData.income_groups || []).map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
        </div>

        {/* Real-Time Recharts Macro Charts */}
        <div className="grid-2" style={{ marginBottom: 18 }}>
          <div className="sub-panel">
            <h3>Formal Credit vs. Total Borrowing &amp; Digital Trail (%)</h3>
            <div className="chart-wrap">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid stroke="rgba(255,255,255,0.08)" strokeDasharray="3 3" />
                  <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} />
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
                  <Bar dataKey="Formal" name="Formal Borrow %" fill="#10b981" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="TotalBorrowing" name="Any Borrow %" fill="#ef4444" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="DigitalPay" name="Digital Pay %" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="sub-panel">
            <h3>Cash-Flow Credit Readiness Index (Top Filtered)</h3>
            <div className="chart-wrap">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid stroke="rgba(255,255,255,0.08)" strokeDasharray="3 3" />
                  <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} />
                  <YAxis domain={[0, 100]} stroke="#94a3b8" fontSize={11} />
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
                  <Bar
                    dataKey="ReadinessIdx"
                    name="Cash-Flow Credit Readiness Index"
                    fill="#f97316"
                    radius={[5, 5, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Sortable Table */}
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th className="sortable" onClick={() => toggleSort("economy")}>Economy</th>
                <th className="sortable" onClick={() => toggleSort("region")}>Region</th>
                <th className="sortable" onClick={() => toggleSort("income_group")}>Income Group</th>
                <th className="sortable" onClick={() => toggleSort("has_account_pct")}>Account %</th>
                <th className="sortable" onClick={() => toggleSort("borrowed_formal_pct")}>Formal Borrow %</th>
                <th className="sortable" onClick={() => toggleSort("informal_credit_gap_pct")}>Credit Gap</th>
                <th className="sortable" onClick={() => toggleSort("inflation_cpi_pct")}>CPI Infl. %</th>
                <th className="sortable" onClick={() => toggleSort("lending_rate_pct")}>Lending Rate %</th>
                <th className="sortable" onClick={() => toggleSort("cash_flow_credit_readiness_index")}>Readiness Idx</th>
              </tr>
            </thead>
            <tbody>
              {filteredRows.map((r) => (
                <tr key={r.iso3}>
                  <td>
                    <strong>{r.economy}</strong>{" "}
                    <span className="mono-tag">{r.iso3}</span>
                  </td>
                  <td>{r.region}</td>
                  <td><span className="chip-muted">{r.income_group}</span></td>
                  <td className="num">{r.has_account_pct}%</td>
                  <td className="num" style={{ color: "#34d399", fontWeight: 600 }}>{r.borrowed_formal_pct}%</td>
                  <td className="num">
                    <span className="gap-badge">{r.informal_credit_gap_pct} pts</span>
                  </td>
                  <td className="num">{r.inflation_cpi_pct}%</td>
                  <td className="num">{r.lending_rate_pct}%</td>
                  <td className="num">
                    <strong style={{ color: "#fb923c" }}>{r.cash_flow_credit_readiness_index}</strong>
                  </td>
                </tr>
              ))}
              {filteredRows.length === 0 && (
                <tr>
                  <td colSpan={9} className="empty-cell">
                    No economies match &ldquo;{searchQuery}&rdquo;. Try clearing the search box or resetting filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="note-box" style={{ marginTop: 14 }}>
          <strong>Scientific Boundary:</strong> Global Findex 2025 &amp; IMF survey benchmarks stay strictly separate from transaction-level XGBoost model training.
        </div>
      </div>

      {/* Open Banking & Mobile-Money API Readiness by Market */}
      <div className="card">
        <div className="card-header-row">
          <div>
            <h2>Open Banking &amp; Payment API Readiness by Market</h2>
            <p className="muted-sub">
              Consent-based access to mobile-money and payment trails varies by country — India and Kenya offer live production rails today, while Nigeria and Ghana bridge via aggregators and pilots.
            </p>
          </div>
          <span className="pill pill-blue">Production Integration Map</span>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Market</th>
                <th>Primary API / Rail</th>
                <th>Observable Cash-Flow Signals</th>
                <th>API Readiness</th>
                <th>FinCycle Rollout Fit</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><strong>India</strong></td>
                <td>UPI + RBI Account Aggregator</td>
                <td>Bank inflow cadence, supplier settlements, savings, EMIs</td>
                <td><span className="pill pill-ok">Live (Production)</span></td>
                <td>Immediate consent-flow ingestion into Model A &amp; B</td>
              </tr>
              <tr>
                <td><strong>Kenya</strong></td>
                <td>Safaricom M-Pesa Daraja G2 API</td>
                <td>Till settlements, Paybill obligations, float balance</td>
                <td><span className="pill pill-ok">Live (Production)</span></td>
                <td>Direct working-capital &amp; restock-frequency extraction</td>
              </tr>
              <tr>
                <td><strong>Nigeria</strong></td>
                <td>CBN Open Banking + Mono / Stitch</td>
                <td>Statement categorization, NIP transfers, POS settlements</td>
                <td><span className="pill pill-primary">Sandbox / Rollout</span></td>
                <td>Aggregator-mediated integration with Tier-2 MFB partners</td>
              </tr>
              <tr>
                <td><strong>Ghana</strong></td>
                <td>GhIPSS + MTN MoMo Partner API</td>
                <td>Mobile-money merchant wallet inflows &amp; utility bills</td>
                <td><span className="pill pill-primary">Bilateral Pilot</span></td>
                <td>Controlled MFI + telco merchant pilot cohorts</td>
              </tr>
              <tr>
                <td><strong>Tanzania</strong></td>
                <td>Airtel Money / TigoPesa Business API</td>
                <td>Agent float turns, wholesale supplier debits</td>
                <td><span className="pill pill-primary">Partner Pilot</span></td>
                <td>Requires telco data-sharing MOU per deployment</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="note-box" style={{ marginTop: 12 }}>
          <strong>Privacy-by-Design Consent Scope:</strong> FinCycle requests read-only tokenized access and stores only derived cash-flow &amp; efficiency ratios — never retaining raw customer PII or full line-item ledgers.
        </div>
      </div>
    </section>
  );
}

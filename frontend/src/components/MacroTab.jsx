import React, { useMemo, useState } from "react";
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
            <span className="kpi-icon kpi-icon-teal"><Landmark size={16} /></span>
          </div>
          <div className="kpi-value">
            {lmicBench ? `${lmicBench.borrowed_formal_pct}% vs ${lmicBench.borrowed_any_pct}%` : "24% vs 59%"}
          </div>
          <div className="kpi-sub">
            Informal credit gap:{" "}
            <strong>{lmicBench ? `${lmicBench.informal_credit_gap_pct} pts` : "35 pts"}</strong> (Global Findex 2025)
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-head">
            <span className="kpi-label">Digital Payment Trail (LMIC)</span>
            <span className="kpi-icon kpi-icon-sky"><Wifi size={16} /></span>
          </div>
          <div className="kpi-value">{lmicBench ? `${lmicBench.digital_payment_pct}%` : "62%"}</div>
          <div className="kpi-sub">
            {lmicBench ? `${lmicBench.digital_merchant_payment_pct}%` : "44%"} digital merchant payments; 82% of account owners
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-head">
            <span className="kpi-label">Emergency Resilience (LMIC)</span>
            <span className="kpi-icon kpi-icon-emerald"><ShieldCheck size={16} /></span>
          </div>
          <div className="kpi-value">{lmicBench ? `${lmicBench.emergency_resilience_pct}%` : "56%"}</div>
          <div className="kpi-sub">
            {lmicBench ? `~${lmicBench.two_month_buffer_pct}%` : "~51%"} can cover 2+ months of household expenses
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-head">
            <span className="kpi-label">Mobile Phone Reach (LMIC)</span>
            <span className="kpi-icon kpi-icon-amber"><Smartphone size={16} /></span>
          </div>
          <div className="kpi-value">{lmicBench ? `${lmicBench.owns_mobile_phone_pct}%` : "84%"}</div>
          <div className="kpi-sub">
            World benchmark: {worldBench ? `${worldBench.owns_mobile_phone_pct}%` : "86%"} ·{" "}
            {lmicBench ? `${lmicBench.phone_password_pct}%` : "60%"} password-protected
          </div>
        </div>
      </div>

      {/* Filters + Charts */}
      <div className="card">
        <div className="card-header-row">
          <div>
            <h2>Global Findex 2025 &amp; IMF Macro Explorer</h2>
            <p className="muted-sub">
              2024 World Bank Global Findex micro-finance inclusion metrics paired with IMF CPI inflation &amp; lending rates.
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

        <div className="grid-2" style={{ marginBottom: 20 }}>
          <div className="sub-panel">
            <div className="sub-panel-head">
              <h3>Formal vs. Any Borrowing (% Adults, 2024)</h3>
              <div className="legend-inline">
                <span><i className="dot" style={{ background: "#0f766e" }} /> Formal</span>
                <span><i className="dot" style={{ background: "#cbd5e1" }} /> Any (Total)</span>
              </div>
            </div>
            {filteredRows.slice(0, 10).map((row) => (
              <div className="bar-row" key={row.iso3}>
                <span className="bar-label" title={row.economy}>{row.economy}</span>
                <div
                  className="bar-track"
                  title={`${row.economy}: Formal ${row.borrowed_formal_pct}% vs Any ${row.borrowed_any_pct}% (Gap ${row.informal_credit_gap_pct} pts)`}
                >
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
                      background: "linear-gradient(90deg, #0f766e, #14b8a6)",
                      position: "relative",
                    }}
                  />
                </div>
                <span className="bar-num">
                  {row.borrowed_formal_pct}% / {row.borrowed_any_pct}%
                </span>
              </div>
            ))}
          </div>

          <div className="sub-panel">
            <div className="sub-panel-head">
              <h3>Digital Payments &amp; Cash-Flow Readiness</h3>
              <div className="legend-inline">
                <span><i className="dot" style={{ background: "#0284c7" }} /> Digital Payment %</span>
              </div>
            </div>
            {filteredRows.slice(0, 10).map((row) => (
              <div className="bar-row" key={row.iso3}>
                <span className="bar-label" title={row.economy}>{row.economy}</span>
                <div
                  className="bar-track"
                  title={`${row.economy}: Digital Payments ${row.digital_payment_pct}% | Readiness Index ${row.cash_flow_credit_readiness_index}`}
                >
                  <div
                    className="bar-fill"
                    style={{
                      width: `${Math.min(100, row.digital_payment_pct)}%`,
                      background: "linear-gradient(90deg, #0284c7, #38bdf8)",
                    }}
                  />
                </div>
                <span className="bar-num">
                  {row.digital_payment_pct}% · Idx {row.cash_flow_credit_readiness_index}
                </span>
              </div>
            ))}
          </div>
        </div>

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
                  <td className="num">{r.borrowed_formal_pct}%</td>
                  <td className="num">
                    <span className="gap-badge">{r.informal_credit_gap_pct} pts</span>
                  </td>
                  <td className="num">{r.inflation_cpi_pct}%</td>
                  <td className="num">{r.lending_rate_pct}%</td>
                  <td className="num">
                    <strong style={{ color: "#0f766e" }}>{r.cash_flow_credit_readiness_index}</strong>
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
          <strong>Scientific Boundary:</strong> Global Findex 2025 &amp; IMF benchmarks frame the macro credit-gap thesis and remain strictly separate from the transaction-level XGBoost training datasets.
        </div>
      </div>
    </section>
  );
}

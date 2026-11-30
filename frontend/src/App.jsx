import React, { useCallback, useEffect, useState } from "react";
import {
  Activity,
  Compass,
  Database,
  Globe2,
  HelpCircle,
  Settings,
  Sliders,
  Sparkles,
  WifiOff,
} from "lucide-react";
import { fetchJson, getApiBase, setApiBase } from "./api";
import GuidedTour from "./components/GuidedTour";
import MacroTab from "./components/MacroTab";
import ScorerTab from "./components/ScorerTab";
import SimulatorTab from "./components/SimulatorTab";
import HistoryProofTab from "./components/HistoryProofTab";

const TOUR_STORAGE_KEY = "fincycle_tour_completed";

export default function App() {
  const [activeTab, setActiveTab] = useState("macro");
  const [error, setError] = useState("");
  const [health, setHealth] = useState(null);

  // Guided Tour & API Settings UI state
  const [tourOpen, setTourOpen] = useState(() => {
    if (typeof window === "undefined") return false;
    return window.localStorage.getItem(TOUR_STORAGE_KEY) !== "true";
  });
  const [tourStep, setTourStep] = useState(0);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [apiInput, setApiInput] = useState(() => getApiBase());

  // Tab 1: Macro Explorer
  const [macroData, setMacroData] = useState({
    count: 0,
    rows: [],
    regions: [],
    income_groups: [],
    benchmarks: [],
  });
  const [regionFilter, setRegionFilter] = useState("All");
  const [incomeFilter, setIncomeFilter] = useState("All");

  // Tab 2 & 3: Presets, Scorer & Simulator
  const [presets, setPresets] = useState({});
  const [activePreset, setActivePreset] = useState("borderline_trader");
  const [creditOptions, setCreditOptions] = useState({});
  const [sdg12Options, setSdg12Options] = useState({});
  const [creditBounds, setCreditBounds] = useState({});
  const [sdg12Bounds, setSdg12Bounds] = useState({});
  const [creditForm, setCreditForm] = useState({});
  const [consumptionForm, setConsumptionForm] = useState({});
  const [profileLabel, setProfileLabel] = useState("Borderline Informal Trader");
  const [saveHistory, setSaveHistory] = useState(false);
  const [scoring, setScoring] = useState(false);
  const [scoreResult, setScoreResult] = useState(null);
  const [savedNotice, setSavedNotice] = useState("");

  const [wasteCutPct, setWasteCutPct] = useState(50);
  const [stabilizationPct, setStabilizationPct] = useState(50);
  const [horizonMonths, setHorizonMonths] = useState(6);
  const [simResult, setSimResult] = useState(null);

  // Tab 4: SQLite History & Validation Proof
  const [assessments, setAssessments] = useState([]);
  const [loadingAssessments, setLoadingAssessments] = useState(false);
  const [metricsData, setMetricsData] = useState(null);

  const loadAssessments = useCallback(async () => {
    setLoadingAssessments(true);
    try {
      const data = await fetchJson("/api/assessments?limit=50");
      setAssessments(data.items || []);
    } catch {
      // ignore if initial backend unavailable; handled by main error banner
    } finally {
      setLoadingAssessments(false);
    }
  }, []);

  const runScoreAndSim = useCallback(
    async (cForm, hForm, cut, stab, months, shouldSave = false, label = profileLabel) => {
      setScoring(true);
      setError("");
      setSavedNotice("");
      try {
        const [scored, simulated] = await Promise.all([
          fetchJson("/api/score", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              credit: cForm,
              consumption: hForm,
              profile_label: label || "Custom Merchant Profile",
              save_history: shouldSave,
            }),
          }),
          fetchJson("/api/simulate", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              credit: cForm,
              consumption: hForm,
              waste_cut_pct: cut,
              cashflow_stabilization_pct: stab,
              horizon_months: months,
            }),
          }),
        ]);
        setScoreResult(scored);
        setSimResult(simulated);
        if (shouldSave && scored.saved_assessment_id) {
          setSavedNotice(`Saved to SQLite as Assessment #${scored.saved_assessment_id}`);
          loadAssessments();
        }
      } catch (err) {
        setError(`Scoring failed: ${err.message}`);
      } finally {
        setScoring(false);
      }
    },
    [loadAssessments, profileLabel]
  );

  const bootstrapApp = useCallback(async () => {
    setError("");
    try {
      const [healthResp, presetsResp, metricsResp, macroResp, assessmentsResp] = await Promise.all([
        fetchJson("/api/health"),
        fetchJson("/api/presets"),
        fetchJson("/api/metrics"),
        fetchJson("/api/macro"),
        fetchJson("/api/assessments?limit=50"),
      ]);
      setHealth(healthResp);
      setPresets(presetsResp.presets);
      setCreditOptions(presetsResp.credit_options || {});
      setSdg12Options(presetsResp.sdg12_options || {});
      setCreditBounds(presetsResp.credit_bounds || {});
      setSdg12Bounds(presetsResp.sdg12_bounds || {});
      setMetricsData(metricsResp);
      setMacroData(macroResp);
      setAssessments(assessmentsResp.items || []);

      const initial = presetsResp.presets.borderline_trader;
      if (initial) {
        setCreditForm(initial.credit);
        setConsumptionForm(initial.consumption);
        setProfileLabel(initial.label);
        await runScoreAndSim(initial.credit, initial.consumption, 50, 50, 6, false, initial.label);
      }
    } catch (err) {
      setHealth(null);
      setError(`Backend connection error: ${err.message}. Verify FastAPI is running on port 8000 or update API Settings.`);
    }
  }, [runScoreAndSim]);

  useEffect(() => {
    bootstrapApp();
  }, [bootstrapApp]);

  useEffect(() => {
    (async () => {
      try {
        const params = new URLSearchParams();
        if (regionFilter !== "All") params.set("region", regionFilter);
        if (incomeFilter !== "All") params.set("income_group", incomeFilter);
        const query = params.toString() ? `?${params.toString()}` : "";
        const data = await fetchJson(`/api/macro${query}`);
        setMacroData(data);
      } catch {
        // handled cleanly by bootstrap error
      }
    })();
  }, [regionFilter, incomeFilter]);

  function handleSelectPreset(key) {
    const p = presets[key];
    if (!p) return;
    setActivePreset(key);
    setCreditForm(p.credit);
    setConsumptionForm(p.consumption);
    setProfileLabel(p.label);
    runScoreAndSim(p.credit, p.consumption, wasteCutPct, stabilizationPct, horizonMonths, false, p.label);
  }

  function updateCreditField(field, val, isNumeric = true) {
    setCreditForm((prev) => ({
      ...prev,
      [field]: isNumeric ? Number(val) : val,
    }));
  }

  function updateConsumptionField(field, val, isNumeric = true) {
    setConsumptionForm((prev) => ({
      ...prev,
      [field]: isNumeric ? Number(val) : val,
    }));
  }

  async function handleSliderChange(nextCut, nextStab, nextMonths) {
    setWasteCutPct(nextCut);
    setStabilizationPct(nextStab);
    setHorizonMonths(nextMonths);
    try {
      const simulated = await fetchJson("/api/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          credit: creditForm,
          consumption: consumptionForm,
          waste_cut_pct: nextCut,
          cashflow_stabilization_pct: nextStab,
          horizon_months: nextMonths,
        }),
      });
      setSimResult(simulated);
    } catch (err) {
      setError(`Simulation failed: ${err.message}`);
    }
  }

  async function handleLoadAssessment(item) {
    setCreditForm(item.credit);
    setConsumptionForm(item.consumption);
    setProfileLabel(item.profile_label);
    setActivePreset("");
    setActiveTab("scorer");
    await runScoreAndSim(item.credit, item.consumption, wasteCutPct, stabilizationPct, horizonMonths, false, item.profile_label);
  }

  async function handleDeleteAssessment(id) {
    try {
      await fetchJson(`/api/assessments/${id}`, { method: "DELETE" });
      await loadAssessments();
    } catch (err) {
      setError(`Failed to delete assessment #${id}: ${err.message}`);
    }
  }

  function closeTour(markCompleted = true) {
    setTourOpen(false);
    if (markCompleted && typeof window !== "undefined") {
      window.localStorage.setItem(TOUR_STORAGE_KEY, "true");
    }
  }

  function handleSaveApiBase(e) {
    e.preventDefault();
    setApiBase(apiInput);
    setSettingsOpen(false);
    bootstrapApp();
  }

  return (
    <div className="app-shell">
      {/* Top Header */}
      <header className="hero-header">
        <div className="brand-block">
          <div className="brand-title-row">
            <span className="brand-logo"><Sparkles size={18} /></span>
            <h1>FinCycle</h1>
            <span className="pill pill-dark">UN SDG 12 &amp; SDG 8</span>
          </div>
          <p className="brand-sub">
            Cash-Flow Credit Readiness, TreeSHAP Explainability &amp; Consumption Waste-Efficiency Engine · Team{" "}
            <strong>The Third Eye of Agamotto</strong>
          </p>
        </div>

        <div className="header-controls">
          {health ? (
            <span className="pill pill-health-ok" title={`Database: ${health.database}`}>
              <Activity size={13} />
              {health.credit_model_family} ({health.credit_calibration}) · SQLite OK
            </span>
          ) : (
            <span className="pill pill-health-err">
              <WifiOff size={13} /> Backend Offline
            </span>
          )}

          <button
            type="button"
            className="btn-header"
            onClick={() => {
              setTourStep(0);
              setTourOpen(true);
            }}
          >
            <HelpCircle size={15} /> Quick Tour
          </button>

          <div className="settings-anchor">
            <button
              type="button"
              className="btn-header"
              onClick={() => setSettingsOpen((prev) => !prev)}
              aria-label="API Settings"
            >
              <Settings size={15} /> API Settings
            </button>

            {settingsOpen && (
              <form className="settings-popover" onSubmit={handleSaveApiBase}>
                <div className="settings-title">FastAPI Backend Endpoint</div>
                <p className="settings-desc">
                  Leave empty for same-origin (`localhost:8000` or Vite proxy), or paste a Render / ngrok HTTPS URL.
                </p>
                <input
                  type="text"
                  placeholder="e.g. http://127.0.0.1:8000"
                  value={apiInput}
                  onChange={(e) => setApiInput(e.target.value)}
                />
                <div className="settings-btns">
                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={() => {
                      setApiInput("");
                      setApiBase("");
                      setSettingsOpen(false);
                      bootstrapApp();
                    }}
                  >
                    Reset Default
                  </button>
                  <button type="submit" className="btn-primary">
                    Apply &amp; Reconnect
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </header>

      {error && (
        <div className="error-banner">
          <span>{error}</span>
          <button type="button" className="btn-mini-danger" onClick={() => setSettingsOpen(true)}>
            Configure API
          </button>
        </div>
      )}

      {/* 4-Tab Navigation */}
      <nav className="nav-tabs" aria-label="Primary Views">
        <button
          type="button"
          className={`tab-btn ${activeTab === "macro" ? "active" : ""}`}
          onClick={() => setActiveTab("macro")}
        >
          <Globe2 size={16} />
          <span>1. Macro Context</span>
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === "scorer" ? "active" : ""}`}
          onClick={() => setActiveTab("scorer")}
        >
          <Compass size={16} />
          <span>2. Dual Scorer &amp; SHAP</span>
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === "simulator" ? "active" : ""}`}
          onClick={() => setActiveTab("simulator")}
        >
          <Sliders size={16} />
          <span>3. Impact Simulator</span>
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === "history" ? "active" : ""}`}
          onClick={() => setActiveTab("history")}
        >
          <Database size={16} />
          <span>4. History &amp; Model Proof</span>
          {assessments.length > 0 && <span className="tab-count">{assessments.length}</span>}
        </button>
      </nav>

      {/* Active View */}
      {activeTab === "macro" && (
        <MacroTab
          macroData={macroData}
          regionFilter={regionFilter}
          incomeFilter={incomeFilter}
          onRegionChange={setRegionFilter}
          onIncomeChange={setIncomeFilter}
        />
      )}

      {activeTab === "scorer" && (
        <ScorerTab
          presets={presets}
          activePreset={activePreset}
          creditOptions={creditOptions}
          sdg12Options={sdg12Options}
          creditBounds={creditBounds}
          sdg12Bounds={sdg12Bounds}
          creditForm={creditForm}
          consumptionForm={consumptionForm}
          profileLabel={profileLabel}
          saveHistory={saveHistory}
          scoring={scoring}
          scoreResult={scoreResult}
          savedNotice={savedNotice}
          onSelectPreset={handleSelectPreset}
          onCreditChange={updateCreditField}
          onConsumptionChange={updateConsumptionField}
          onProfileLabelChange={setProfileLabel}
          onSaveHistoryChange={setSaveHistory}
          onRunScore={(shouldSave) =>
            runScoreAndSim(
              creditForm,
              consumptionForm,
              wasteCutPct,
              stabilizationPct,
              horizonMonths,
              shouldSave,
              profileLabel
            )
          }
        />
      )}

      {activeTab === "simulator" && (
        <SimulatorTab
          presets={presets}
          activePreset={activePreset}
          wasteCutPct={wasteCutPct}
          stabilizationPct={stabilizationPct}
          horizonMonths={horizonMonths}
          simResult={simResult}
          onSelectPreset={handleSelectPreset}
          onSliderChange={handleSliderChange}
        />
      )}

      {activeTab === "history" && (
        <HistoryProofTab
          assessments={assessments}
          loadingAssessments={loadingAssessments}
          metricsData={metricsData}
          onRefreshAssessments={loadAssessments}
          onLoadAssessment={handleLoadAssessment}
          onDeleteAssessment={handleDeleteAssessment}
        />
      )}

      {/* 5-Step Interactive First-Visit Guided Tour */}
      <GuidedTour
        open={tourOpen}
        stepIndex={tourStep}
        onStepChange={setTourStep}
        onTabChange={setActiveTab}
        onClose={closeTour}
      />
    </div>
  );
}

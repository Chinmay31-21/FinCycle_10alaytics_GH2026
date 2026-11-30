import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Activity,
  Compass,
  Database,
  Globe2,
  HelpCircle,
  LogOut,
  Settings,
  Sliders,
  Sparkles,
  User,
  WifiOff,
} from "lucide-react";
import { fetchJson, getApiBase, getAuthToken, setApiBase, setAuthToken } from "./api";
import GuidedTour from "./components/GuidedTour";
import LoginPage from "./components/LoginPage";
import MacroTab from "./components/MacroTab";
import ScorerTab from "./components/ScorerTab";
import SimulatorTab from "./components/SimulatorTab";
import HistoryProofTab from "./components/HistoryProofTab";
import ProfileTab from "./components/ProfileTab";

const TOUR_STORAGE_KEY = "fincycle_tour_completed";

export default function App() {
  const [user, setUser] = useState(null);
  const [demoAccounts, setDemoAccounts] = useState([]);
  const [authReady, setAuthReady] = useState(false);

  const [activeTab, setActiveTab] = useState("scorer");
  const [error, setError] = useState("");
  const [health, setHealth] = useState(null);

  // Guided Tour & API Settings UI state
  const [tourOpen, setTourOpen] = useState(false);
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

  // Tab 2 & 3: Presets, Scorer, Session Real-Time Telemetry & Simulator
  const [presets, setPresets] = useState({});
  const [merchantSectors, setMerchantSectors] = useState([]);
  const [merchantSector, setMerchantSector] = useState("auto");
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
  const [sessionCalculations, setSessionCalculations] = useState([]);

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
      // handled cleanly by main health check
    } finally {
      setLoadingAssessments(false);
    }
  }, []);

  const profileLabelRef = useRef(profileLabel);
  profileLabelRef.current = profileLabel;
  const merchantSectorRef = useRef(merchantSector);
  merchantSectorRef.current = merchantSector;

  const runScoreAndSim = useCallback(
    async (cForm, hForm, cut, stab, months, shouldSave = false, label = undefined, sector = undefined) => {
      const resolvedLabel = label ?? profileLabelRef.current ?? "Custom Merchant Profile";
      const resolvedSector = sector ?? merchantSectorRef.current ?? "auto";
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
              profile_label: resolvedLabel,
              save_history: shouldSave,
              merchant_sector: resolvedSector,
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
              merchant_sector: resolvedSector,
            }),
          }),
        ]);
        setScoreResult(scored);
        setSimResult(simulated);

        // Stream calculation snapshot into real-time session charts
        setSessionCalculations((prev) => {
          const nextIdx = prev.length + 1;
          const nextEntry = {
            step: `Calc #${nextIdx}`,
            label: resolvedLabel,
            credit_readiness: scored.formal_credit_readiness_pct,
            sdg12_score: scored.sdg12_efficiency_score,
            monthly_waste: scored.predicted_monthly_waste_savings,
            annual_waste: scored.predicted_annual_waste_savings,
          };
          return [...prev.slice(-14), nextEntry];
        });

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
    [loadAssessments]
  );

  const bootstrapApp = useCallback(async () => {
    setError("");
    try {
      const [healthResp, presetsResp, metricsResp, macroResp, demoResp, assessmentsResp] = await Promise.all([
        fetchJson("/api/health"),
        fetchJson("/api/presets"),
        fetchJson("/api/metrics"),
        fetchJson("/api/macro"),
        fetchJson("/api/auth/demo-accounts"),
        fetchJson("/api/assessments?limit=50"),
      ]);
      setHealth(healthResp);
      setPresets(presetsResp.presets);
      setMerchantSectors(presetsResp.merchant_sectors || []);
      setCreditOptions(presetsResp.credit_options || {});
      setSdg12Options(presetsResp.sdg12_options || {});
      setCreditBounds(presetsResp.credit_bounds || {});
      setSdg12Bounds(presetsResp.sdg12_bounds || {});
      setMetricsData(metricsResp);
      setMacroData(macroResp);
      setDemoAccounts(demoResp.accounts || []);
      setAssessments(assessmentsResp.items || []);

      let resolvedUser = null;
      if (getAuthToken()) {
        try {
          const meResp = await fetchJson("/api/auth/me");
          resolvedUser = meResp.user;
          setUser(resolvedUser);
        } catch {
          setAuthToken(null);
          setUser(null);
        }
      }

      const targetPresetKey = resolvedUser?.default_preset || "borderline_trader";
      const initial = presetsResp.presets[targetPresetKey] || presetsResp.presets.borderline_trader;
      if (initial) {
        setActivePreset(targetPresetKey);
        setCreditForm(initial.credit);
        setConsumptionForm(initial.consumption);
        setProfileLabel(initial.label);
        setWasteCutPct(resolvedUser?.waste_reduction_goal_pct ?? 50);
        await runScoreAndSim(
          initial.credit,
          initial.consumption,
          resolvedUser?.waste_reduction_goal_pct ?? 50,
          50,
          6,
          false,
          initial.label
        );
      }
    } catch (err) {
      setHealth(null);
      setError(`Backend connection error: ${err.message}. Verify FastAPI is running on port 8000.`);
    } finally {
      setAuthReady(true);
    }
  }, [runScoreAndSim]);

  const didInitRef = useRef(false);
  useEffect(() => {
    if (didInitRef.current) return;
    didInitRef.current = true;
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
        // handled via main health error
      }
    })();
  }, [regionFilter, incomeFilter]);

  async function applyPostAuthSetup(authSession) {
    setAuthToken(authSession.token);
    setUser(authSession.user);

    const presetKey = authSession.user.default_preset || "borderline_trader";
    const preset = presets[presetKey] || presets.borderline_trader;
    const goalCut = authSession.user.waste_reduction_goal_pct ?? 50;
    if (preset) {
      setActivePreset(presetKey);
      setCreditForm(preset.credit);
      setConsumptionForm(preset.consumption);
      setProfileLabel(preset.label);
      setWasteCutPct(goalCut);
      await runScoreAndSim(preset.credit, preset.consumption, goalCut, 50, 6, false, preset.label);
    }
    loadAssessments();

    if (typeof window !== "undefined" && window.localStorage.getItem(TOUR_STORAGE_KEY) !== "true") {
      setTourStep(0);
      setTourOpen(true);
    }
  }

  async function handleLogin(creds) {
    const res = await fetchJson("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(creds),
    });
    await applyPostAuthSetup(res);
  }

  async function handleRegister(payload) {
    const res = await fetchJson("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    await applyPostAuthSetup(res);
  }

  async function handleLogout() {
    try {
      await fetchJson("/api/auth/logout", { method: "POST" });
    } catch {
      // clear local token anyway
    }
    setAuthToken(null);
    setUser(null);
    setActiveTab("scorer");
  }

  async function handleSaveProfile(updates) {
    const res = await fetchJson("/api/auth/profile", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(updates),
    });
    if (res.user) {
      setUser(res.user);
    }
  }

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

  function handleSelectSector(nextSector) {
    setMerchantSector(nextSector);
    runScoreAndSim(
      creditForm,
      consumptionForm,
      wasteCutPct,
      stabilizationPct,
      horizonMonths,
      false,
      profileLabel,
      nextSector
    );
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
          merchant_sector: merchantSectorRef.current,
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

  // Reusable API Settings modal/popover for both pre-login & main workspace
  const settingsPopover = settingsOpen && (
    <form className="settings-popover" onSubmit={handleSaveApiBase}>
      <div className="settings-title">FastAPI Backend Endpoint</div>
      <p className="settings-desc">
        Leave blank for same-origin (<code>localhost:8000</code>), or enter your hosted Render / ngrok URL.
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
          Reset
        </button>
        <button type="submit" className="btn-primary">
          Apply
        </button>
      </div>
    </form>
  );

  // Show atmospheric Pre-Login Homepage & Auth Portal if unauthenticated
  if (!authReady) {
    return (
      <div className="login-stage" style={{ backgroundImage: "url(/images/fincycle-hero-bg.jpg)" }}>
        <div className="login-scrim" />
        <div className="login-shell" style={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: "85vh" }}>
          <div className="card card-glow-orange">
            <strong>Initializing FinCycle Neural &amp; SQLite Engine...</strong>
          </div>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <>
        <LoginPage
          health={health}
          metricsData={metricsData}
          demoAccounts={demoAccounts}
          error={error}
          onLogin={handleLogin}
          onRegister={handleRegister}
          onOpenApiSettings={() => setSettingsOpen((prev) => !prev)}
        />
        {settingsOpen && (
          <div className="modal-backdrop" onClick={() => setSettingsOpen(false)}>
            <div onClick={(e) => e.stopPropagation()} style={{ position: "relative" }}>
              <div style={{ position: "relative" }}>{settingsPopover}</div>
            </div>
          </div>
        )}
      </>
    );
  }

  const userInitials = (user.full_name || "FC")
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="app-shell">
      {/* Top Metallic Header */}
      <header className="hero-header">
        <div className="brand-block">
          <div className="brand-title-row">
            <span className="brand-logo"><Sparkles size={18} /></span>
            <h1>FinCycle</h1>
            <span className="pill pill-dark">UN SDG 12 &amp; SDG 8</span>
          </div>
          <p className="brand-sub">
            Cash-Flow Credit Readiness, TreeSHAP &amp; Real-Time Waste Analytics · Team{" "}
            <strong style={{ color: "#fdba74" }}>The Third Eye of Agamotto</strong>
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
              <Settings size={15} /> API
            </button>
            {settingsPopover}
          </div>

          <button
            type="button"
            className="user-chip"
            onClick={() => setActiveTab("profile")}
            title="View Profile & Personal Telemetry"
          >
            <span className="user-dot" style={{ background: user.avatar_color || "#f97316" }}>
              {userInitials}
            </span>
            <span>{user.full_name.split(" ")[0]}</span>
          </button>

          <button type="button" className="btn-header" onClick={handleLogout} title="Sign Out">
            <LogOut size={14} /> Sign Out
          </button>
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

      {/* 5-Tab Navigation */}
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
          <span>2. Dual Scorer &amp; Live Charts</span>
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
        <button
          type="button"
          className={`tab-btn ${activeTab === "profile" ? "active" : ""}`}
          onClick={() => setActiveTab("profile")}
        >
          <User size={16} />
          <span>5. Profile</span>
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
          merchantSectors={merchantSectors}
          merchantSector={merchantSector}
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
          sessionCalculations={sessionCalculations}
          savedNotice={savedNotice}
          onSelectPreset={handleSelectPreset}
          onSelectSector={handleSelectSector}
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
              profileLabel,
              merchantSector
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

      {activeTab === "profile" && (
        <ProfileTab
          user={user}
          assessments={assessments}
          sessionCalculations={sessionCalculations}
          presets={presets}
          onSaveProfile={handleSaveProfile}
          onLogout={handleLogout}
          onNavigateTab={setActiveTab}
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

import { useCallback, useEffect, useRef, useState } from "react";
import {
  deleteAssessment,
  getAssessments,
  getHealth,
  getMacro,
  getMetrics,
  getPresets,
  postScore,
  postSimulate,
} from "./api";
import type {
  AssessmentsResponse,
  CreditInput,
  ConsumptionInput,
  HealthResponse,
  MacroResponse,
  MetricsResponse,
  PresetsResponse,
  ScoreResponse,
  SimulateResponse,
  AssessmentItem,
} from "./types";
import { Header } from "./components/Header";
import { OfflineBanner } from "./components/ui";
import { TourOverlay, markTourCompleted, tourCompleted } from "./components/Tour";
import { TourOverlay, markTourCompleted, tourCompleted } from "./components/Tour";
import { TABS, type TabId } from "./constants";

const POLL_INTERVAL_MS = 30000;

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>("macro");
  const [offline, setOffline] = useState(false);
  const [showBanner, setShowBanner] = useState(false);

  // Tour
  const [tourStep, setTourStep] = useState<number | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);

  // Health
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [healthState, setHealthState] = useState<"ok" | "error" | "checking">("checking");

  // Data
  const [macro, setMacro] = useState<MacroResponse | null>(null);
  const [region, setRegion] = useState("All");
  const [incomeGroup, setIncomeGroup] = useState("All");
  const [presetsResponse, setPresetsResponse] = useState<PresetsResponse | null>(null);
  const [activePreset, setActivePreset] = useState("borderline_trader");
  const [creditForm, setCreditForm] = useState<CreditInput>({});
  const [consumptionForm, setConsumptionForm] = useState<ConsumptionInput>({});
  const [profileLabel, setProfileLabel] = useState("");
  const [scoreResult, setScoreResult] = useState<ScoreResponse | null>(null);
  const [scoring, setScoring] = useState(false);

  // Simulator
  const [wasteCutPct, setWasteCutPct] = useState(50);
  const [stabilizationPct, setStabilizationPct] = useState(50);
  const [horizonMonths, setHorizonMonths] = useState(6);
  const [simResult, setSimResult] = useState<SimulateResponse | null>(null);
  const [simulating, setSimulating] = useState(false);

  // History & metrics
  const [assessments, setAssessments] = useState<AssessmentsResponse | null>(null);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [metrics, setMetrics] = useState<MetricsResponse | null>(null);

  const creditFormRef = useRef(creditForm);
  const consumptionFormRef = useRef(consumptionForm);
  creditFormRef.current = creditForm;
  consumptionFormRef.current = consumptionForm;

  const refreshHealth = useCallback(async () => {
    setHealthState("checking");
    try {
      const h = await getHealth();
      setHealth(h);
      setHealthState("ok");
      setOffline(false);
    } catch {
      setHealth(null);
      setHealthState("error");
      setOffline(true);
    }
  }, []);

  // Health polling
  useEffect(() => {
    refreshHealth();
    const t = setInterval(refreshHealth, POLL_INTERVAL_MS);
    return () => clearInterval(t);
  }, [refreshHealth]);

  // Initial load: presets + metrics + macro, then auto-score borderline preset (no save)
  useEffect(() => {
    (async () => {
      try {
        const [presetsResp, metricsResp] = await Promise.all([getPresets(), getMetrics()]);
        setPresetsResponse(presetsResp);
        setMetrics(metricsResp);
        const initial = presetsResp.presets.borderline_trader;
        if (initial) {
          setCreditForm(initial.credit);
          setConsumptionForm(initial.consumption);
          setProfileLabel(initial.label);
          try {
            const [scored, simulated] = await Promise.all([
              postScore(initial.credit, initial.consumption, initial.label, false),
              postSimulate(initial.credit, initial.consumption, 50, 50, 6),
            ]);
            setScoreResult(scored);
            setSimResult(simulated);
          } catch {
            /* scoring errors surface via offline banner / retry buttons */
          }
        }
      } catch {
        setOffline(true);
        setShowBanner(true);
      }
    })();
  }, []);

  // Macro fetch (refetch on filter change)
  useEffect(() => {
    (async () => {
      try {
        const data = await getMacro(region === "All" ? undefined : region, incomeGroup === "All" ? undefined : incomeGroup);
        setMacro(data);
        setOffline(false);
        setShowBanner(false);
      } catch {
        setOffline(true);
        setShowBanner(true);
      }
    })();
  }, [region, incomeGroup]);

  async function runScore(save: boolean) {
    setScoring(true);
    try {
      const label = profileLabel.trim() || "Custom Merchant Profile";
      const scored = await postScore(creditForm, consumptionForm, label, save);
      setScoreResult(scored);
      if (save) {
        setLoadingHistory(true);
        getAssessments()
          .then(setAssessments)
          .catch(() => {})
          .finally(() => setLoadingHistory(false));
      }
      // refresh simulator baseline too
      postSimulate(creditForm, consumptionForm, wasteCutPct, stabilizationPct, horizonMonths)
        .then(setSimResult)
        .catch(() => {});
    } catch {
      setOffline(true);
      setShowBanner(true);
    } finally {
      setScoring(false);
    }
  }

  const debouncedSimRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const runSimulate = useCallback(
    (cut: number, stab: number, months: number) => {
      setSimulating(true);
      postSimulate(creditFormRef.current, consumptionFormRef.current, cut, stab, months)
        .then(setSimResult)
        .catch(() => {})
        .finally(() => setSimulating(false));
    },
    []
  );

  const scheduleSimulate = useCallback(
    (cut: number, stab: number, months: number) => {
      if (debouncedSimRef.current) clearTimeout(debouncedSimRef.current);
      debouncedSimRef.current = setTimeout(() => runSimulate(cut, stab, months), 250);
    },
    [runSimulate]
  );

  function applyPreset(key: string) {
    const p = presetsResponse?.presets[key];
    if (!p) return;
    setActivePreset(key);
    setCreditForm(p.credit);
    setConsumptionForm(p.consumption);
    setProfileLabel(p.label);
    // Score immediately with the preset's own inputs
    setScoring(true);
    Promise.all([
      postScore(p.credit, p.consumption, p.label, false),
      postSimulate(p.credit, p.consumption, wasteCutPct, stabilizationPct, horizonMonths),
    ])
      .then(([scored, simulated]) => {
        setScoreResult(scored);
        setSimResult(simulated);
      })
      .catch(() => {})
      .finally(() => setScoring(false));
  }

  async function reloadHistory() {
    setLoadingHistory(true);
    try {
      setAssessments(await getAssessments());
    } catch {
      /* offline banner already covers connectivity */
    } finally {
      setLoadingHistory(false);
    }
  }

  async function handleDelete(id: number) {
    try {
      await deleteAssessment(id);
      await reloadHistory();
    } catch {
      /* leave list as-is on failure */
    }
  }

  function loadIntoScorer(item: AssessmentItem) {
    setCreditForm(item.credit);
    setConsumptionForm(item.consumption);
    setProfileLabel(item.profile_label);
    setActivePreset("");
    setScoreResult(item.result);
    setScoring(false);
    setActiveTab("scorer");
    postSimulate(item.credit, item.consumption, wasteCutPct, stabilizationPct, horizonMonths)
      .then(setSimResult)
      .catch(() => {});
  }

  // Guided tour
  useEffect(() => {
    if (!tourCompleted()) setTourStep(0);
  }, []);

  function closeTour() {
    setTourStep(null);
    markTourCompleted();
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Header
        activeTab={activeTab}
        onTab={(id) => setActiveTab(id as TabId)}
        health={health}
        healthState={healthState}
        onQuickTour={() => setTourStep(0)}
        refreshHealth={refreshHealth}
        settingsOpen={settingsOpen}
        setSettingsOpen={setSettingsOpen}
      />

      <main className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6">
        {showBanner && offline && <OfflineBanner onOpenSettings={() => setSettingsOpen(true)} />}

        {activeTab === "macro" && (
          <MacroView
            macro={macro}
            offline={offline}
            region={region}
            incomeGroup={incomeGroup}
            onRegionChange={setRegion}
            onIncomeChange={setIncomeGroup}
          />
        )}

        {activeTab === "scorer" && (
          <ScorerView
            presets={presetsResponse?.presets ?? {}}
            presetsResponse={presetsResponse}
            activePreset={activePreset}
            onPreset={applyPreset}
            creditForm={creditForm}
            consumptionForm={consumptionForm}
            setCreditField={(k, v) => setCreditForm((prev) => ({ ...prev, [k]: v }))}
            setConsumptionField={(k, v) => setConsumptionForm((prev) => ({ ...prev, [k]: v }))}
            scoreResult={scoreResult}
            scoring={scoring}
            onRun={() => runScore(false)}
            onSave={() => runScore(true)}
            profileLabel={profileLabel}
            setProfileLabel={setProfileLabel}
          />
        )}

        {activeTab === "simulator" && (
          <SimulatorView
            creditForm={creditForm}
            consumptionForm={consumptionForm}
            presets={presetsResponse?.presets ?? {}}
            activePreset={activePreset}
            onPreset={applyPreset}
            wasteCutPct={wasteCutPct}
            setWasteCutPct={setWasteCutPct}
            stabilizationPct={stabilizationPct}
            setStabilizationPct={setStabilizationPct}
            horizonMonths={horizonMonths}
            setHorizonMonths={setHorizonMonths}
            simResult={simResult}
            simulating={simulating}
            onSimulate={scheduleSimulate}
          />
        )}

        {activeTab === "history" && (
          <HistoryView
            assessments={assessments}
            loadingHistory={loadingHistory}
            onReloadHistory={reloadHistory}
            onLoadIntoScorer={loadIntoScorer}
            onDelete={handleDelete}
            metrics={metrics}
            apiBase={import.meta.env.VITE_API_BASE || "http://127.0.0.1:8000"}
          />
        )}
      </main>

      {tourStep !== null && (
        <TourOverlay
          stepIndex={tourStep}
          onNext={() => setTourStep((s) => (s === null ? null : Math.min(s + 1, 4)))}
          onBack={() => setTourStep((s) => (s === null ? null : Math.max(s - 1, 0)))}
          onSkip={closeTour}
          onFinish={closeTour}
        />
      )}
    </div>
  );
}

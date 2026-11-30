import { useEffect, useRef, useState } from "react";
import { CheckCircle2, CircleX, Database, GraduationCap, Settings2, X } from "lucide-react";
import { getApiBase, setApiBase } from "../api";
import type { HealthResponse } from "../types";
import { StatusPill } from "./ui";

export function Header({
  activeTab,
  onTab,
  health,
  healthState,
  onQuickTour,
  refreshHealth,
  settingsOpen,
  setSettingsOpen,
}: {
  activeTab: string;
  onTab: (id: string) => void;
  health: HealthResponse | null;
  healthState: "ok" | "error" | "checking";
  onQuickTour: () => void;
  refreshHealth: () => void;
  settingsOpen: boolean;
  setSettingsOpen: (open: boolean) => void;
}) {
  const [draft, setDraft] = useState(getApiBase());
  const [testState, setTestState] = useState<"idle" | "testing" | "pass" | "fail">("idle");
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!settingsOpen) return;
    setDraft(getApiBase());
    setTestState("idle");
    function onDown(e: MouseEvent) {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) setSettingsOpen(false);
    }
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [settingsOpen]);

  const tabs = [
    { id: "macro", label: "1. Macro Context" },
    { id: "scorer", label: "2. Dual Scorer & SHAP" },
    { id: "simulator", label: "3. Impact Simulator" },
    { id: "history", label: "4. History & Proof" },
  ];

  async function testConnection() {
    setTestState("testing");
    setApiBase(draft);
    try {
      const res = await fetch(`${getApiBase()}/api/health`);
      if (res.ok) {
        setTestState("pass");
        refreshHealth();
      } else setTestState("fail");
    } catch {
      setTestState("fail");
    }
  }

  const healthLabel =
    healthState === "ok" && health
      ? `${health.credit_model_family} · ${health.credit_calibration} · ${health.database.includes("sqlite") ? "SQLite OK" : health.database}`
      : healthState === "checking"
        ? "Checking backend…"
        : "Backend offline";

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/90 backdrop-blur">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-3 px-4 py-3 sm:px-6">
        {/* Brand */}
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-teal-600 to-teal-800 text-lg font-black text-white shadow-card">
            F
          </div>
          <div>
            <div className="text-lg font-extrabold leading-tight tracking-tight text-slate-900">
              Fin<span className="text-teal-700">Cycle</span>
            </div>
            <div className="text-[0.7rem] leading-tight text-slate-500">Cash-Flow Credit &amp; UN SDG 12 Waste-Efficiency Engine</div>
          </div>
        </div>

        {/* Tabs */}
        <nav className="order-3 flex w-full flex-wrap items-center gap-1 rounded-full border border-slate-200 bg-slate-50 p-1 lg:order-2 lg:w-auto lg:flex-1 lg:justify-center">
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => onTab(t.id)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors sm:text-[0.8rem] ${
                activeTab === t.id ? "bg-teal-700 text-white shadow" : "text-slate-600 hover:bg-white hover:text-teal-800"
              }`}
            >
              {t.label}
            </button>
          ))}
        </nav>

        {/* Right controls */}
        <div className="order-2 ml-auto flex items-center gap-2 lg:order-3">
          <StatusPill state={healthState} label={healthLabel} />
          <button
            onClick={onQuickTour}
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:border-teal-500 hover:text-teal-800"
          >
            <GraduationCap className="h-3.5 w-3.5" /> Quick Tour
          </button>
          <div className="relative" ref={popoverRef}>
            <button
              onClick={() => setSettingsOpen((o) => !o)}
              aria-label="API Settings"
              className="rounded-full border border-slate-200 p-2 text-slate-500 hover:border-teal-500 hover:text-teal-800"
            >
              <Settings2 className="h-4 w-4" />
            </button>
            {settingsOpen && (
              <div className="absolute right-0 top-11 z-50 w-80 rounded-xl border border-slate-200 bg-white p-4 shadow-xl animate-pop-in">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-bold text-slate-900">API Settings</h4>
                  <button onClick={() => setSettingsOpen(false)} className="rounded p-1 text-slate-400 hover:bg-slate-100" aria-label="Close">
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <label className="mt-3 flex flex-col gap-1 text-xs font-semibold text-slate-500">
                  Backend URL (API_BASE)
                  <input
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder="http://127.0.0.1:8000"
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 font-mono text-xs text-slate-900"
                  />
                </label>
                <button
                  onClick={testConnection}
                  disabled={testState === "testing"}
                  className="mt-3 w-full rounded-lg bg-teal-700 px-3 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
                >
                  {testState === "testing" ? "Testing…" : "Save & Test Connection"}
                </button>
                {testState === "pass" && (
                  <div className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Connection successful.
                  </div>
                )}
                {testState === "fail" && (
                  <div className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-red-700">
                    <CircleX className="h-3.5 w-3.5" /> Could not reach the backend at this URL.
                  </div>
                )}
                <div className="mt-3 flex items-start gap-1.5 rounded-lg bg-slate-50 p-2.5 text-[0.7rem] leading-relaxed text-slate-500">
                  <Database className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  Saved locally. For the Bolt preview use an HTTPS URL (Render, Railway, or ngrok) since the sandbox cannot reach localhost.
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}

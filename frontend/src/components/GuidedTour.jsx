import React, { useEffect } from "react";
import { ArrowLeft, ArrowRight, CheckCircle2, Compass, Globe2, Sliders, Sparkles, UserCheck, X } from "lucide-react";

const TOUR_STEPS = [
  {
    id: "welcome",
    tab: "scorer",
    icon: Sparkles,
    badge: "3-Stage FinCycle Bridge",
    title: "Welcome to FinCycle Workspace",
    body: "FinCycle converts everyday cash-flow & consumption patterns into Formal Credit Readiness (SDG 8) and UN SDG 12 Waste Efficiency — with live real-time Recharts analytics after every calculation.",
    highlight: "All predictions run live on our 5-fold Isotonic calibrated XGBoost engine and C++ TreeSHAP.",
  },
  {
    id: "macro",
    tab: "macro",
    icon: Globe2,
    badge: "Step 1 · Global Findex 2025 & IMF",
    title: "Benchmark the LMIC Credit Gap",
    body: "Explore 24 macro economies from the Global Findex 2025 Database paired with IMF CPI inflation & lending rates via interactive grouped bar charts and sortable tables.",
    highlight: "Notice how 59% of LMIC adults borrow vs. only 24% formally — while 62% already use digital payments.",
  },
  {
    id: "scorer",
    tab: "scorer",
    icon: Compass,
    badge: "Step 2 · Live Scorer & Real-Time Charts",
    title: "Calculate Credit Readiness & Watch Live Charts",
    body: "Switch presets or adjust liquidity, credit, and spending values. Each calculation instantaneously updates the glowing Blue/Green dials, Monthly Cash-Flow Allocation Donut, Live Telemetry Timeline, and TreeSHAP drivers.",
    highlight: "Save any calculation snapshot straight into SQLite (`fincycle.db`) tied to your signed-in account.",
  },
  {
    id: "simulator",
    tab: "simulator",
    icon: Sliders,
    badge: "Step 3 · Waste-Linked Simulator",
    title: "Simulate Waste-Cut Credit Uplift",
    body: "Drag the Waste Reduction %, Cash-Flow Stabilization %, and Horizon sliders to project multi-month cash buffer recovery, emergency runway growth, and Low/Base/High scenario curves (tagged SIMULATED).",
    highlight: "Live Recharts trajectory curves reveal how SDG 12 cuts convert directly into working capital headroom.",
  },
  {
    id: "profile",
    tab: "profile",
    icon: UserCheck,
    badge: "Step 4 · Profile, SQLite & 80/20 Proof",
    title: "Track Your Profile & Model Proof",
    body: "Manage your merchant profile & SDG 12 goal in the Profile tab, and audit saved SQLite runs alongside 80/20 ROC-AUC (0.8962), Isotonic ECE (0.0075), and R² (0.8679) charts in History & Model Proof.",
    highlight: "Replay this tour anytime via 'Quick Tour' in the top header.",
  },
];

export default function GuidedTour({ open, stepIndex, onStepChange, onTabChange, onClose }) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose(true);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const step = TOUR_STEPS[stepIndex] || TOUR_STEPS[0];
  const Icon = step.icon;
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === TOUR_STEPS.length - 1;

  const goTo = (nextIdx) => {
    const bounded = Math.max(0, Math.min(TOUR_STEPS.length - 1, nextIdx));
    onStepChange(bounded);
    const targetTab = TOUR_STEPS[bounded].tab;
    if (targetTab) onTabChange(targetTab);
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="FinCycle Interactive Guided Tour"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose(true);
      }}
    >
      <div className="tour-modal">
        <div className="tour-top">
          <span className="pill pill-primary">
            <Icon size={14} /> {step.badge}
          </span>
          <div className="tour-top-right">
            <span className="tour-counter">
              {stepIndex + 1} / {TOUR_STEPS.length}
            </span>
            <button className="icon-btn" onClick={() => onClose(true)} aria-label="Close tour">
              <X size={16} />
            </button>
          </div>
        </div>

        <h2 className="tour-title">{step.title}</h2>
        <p className="tour-body">{step.body}</p>
        <div className="tour-callout">{step.highlight}</div>

        <div className="tour-progress-dots" aria-hidden="true">
          {TOUR_STEPS.map((s, idx) => (
            <button
              key={s.id}
              className={`tour-dot ${idx === stepIndex ? "active" : idx < stepIndex ? "done" : ""}`}
              onClick={() => goTo(idx)}
              title={s.title}
            />
          ))}
        </div>

        <div className="tour-actions">
          <button className="btn-ghost" onClick={() => onClose(true)}>
            Skip Tour
          </button>
          <div className="tour-nav-btns">
            {!isFirst && (
              <button className="btn-secondary" onClick={() => goTo(stepIndex - 1)}>
                <ArrowLeft size={15} /> Back
              </button>
            )}
            {!isLast ? (
              <button className="btn-primary" onClick={() => goTo(stepIndex + 1)}>
                Next Step <ArrowRight size={15} />
              </button>
            ) : (
              <button className="btn-primary" onClick={() => onClose(true)}>
                <CheckCircle2 size={15} /> Finish &amp; Explore
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

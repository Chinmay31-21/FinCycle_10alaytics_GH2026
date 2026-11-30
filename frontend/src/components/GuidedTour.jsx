import React, { useEffect } from "react";
import { ArrowLeft, ArrowRight, CheckCircle2, Compass, Globe2, Sliders, Sparkles, Database, X } from "lucide-react";

const TOUR_STEPS = [
  {
    id: "welcome",
    tab: "macro",
    icon: Sparkles,
    badge: "3-Stage FinCycle Bridge",
    title: "Welcome to FinCycle",
    body: "FinCycle converts everyday cash-flow & spending behavior into two calibrated intelligence scores: Formal Credit Readiness (SDG 8) and Resource Waste Efficiency (SDG 12) — showing how cutting waste directly unlocks formal working capital.",
    highlight: "Use this 60-second tour to walk through every live module backed by FastAPI, XGBoost + Isotonic Calibration, TreeSHAP, and SQLite.",
  },
  {
    id: "macro",
    tab: "macro",
    icon: Globe2,
    badge: "Step 1 · Global Findex 2025 & IMF",
    title: "Explore the Formal Borrowing Gap",
    body: "Filter verified 2024 Global Findex Survey benchmarks paired with IMF CPI inflation & lending rates. Notice how 59% of LMIC adults borrow, yet only 24% borrow formally — while 62% already leave a digital payment trail.",
    highlight: "Macro survey benchmarks stay strictly separate from transaction-level ML training for scientific integrity.",
  },
  {
    id: "scorer",
    tab: "scorer",
    icon: Compass,
    badge: "Step 2 · Live Dual-Scorer & TreeSHAP",
    title: "Score Merchants with Calibrated AI",
    body: "Switch between the 3 merchant archetypes or edit any liquidity, debt, and consumption field. FinCycle routes the merchant to Green Working Capital, Bridge Stabilization, or Relief Priority and reveals exact TreeSHAP log-odds drivers.",
    highlight: "Toggle 'Save to History' or click 'Run & Save' to persist any run into SQLite (fincycle.db).",
  },
  {
    id: "simulator",
    tab: "simulator",
    icon: Sliders,
    badge: "Step 3 · Waste-Linked Simulator",
    title: "Turn Waste Cuts into Credit Uplift",
    body: "Adjust SDG 12 Waste Reduction %, Cash-Flow Stabilization %, and Savings Horizon sliders to simulate how avoided perishables/utility waste rebuilds emergency runway and reduces debt pressure.",
    highlight: "Every simulator projection is explicitly tagged SIMULATED with transparent stated assumptions.",
  },
  {
    id: "history",
    tab: "history",
    icon: Database,
    badge: "Step 4 · SQLite Runs & 80/20 Proof",
    title: "Inspect Saved Runs & Calibration Proof",
    body: "Reload or manage merchant assessments stored in SQLite, compare LightGBM vs. XGBoost vs. Isotonic Calibration (ECE 0.0075, ROC-AUC 0.8962), and zoom into the 80/20 diagnostic verification charts.",
    highlight: "You can replay this walkthrough anytime from the 'Quick Tour' button in the top header.",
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

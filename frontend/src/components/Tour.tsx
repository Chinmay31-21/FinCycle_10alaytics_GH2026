import { useEffect, useRef } from "react";
import { ArrowLeft, ArrowRight, CheckCircle2, X } from "lucide-react";

export interface TourStep {
  title: string;
  body: string;
}

export const TOUR_STEPS: TourStep[] = [
  {
    title: "Welcome to FinCycle",
    body: "FinCycle is a 3-stage bridge: it turns everyday merchant cash-flow and spending patterns into two live scores — calibrated Formal Credit Readiness and UN SDG 12 Waste Efficiency — so lower waste unlocks safer, cheaper formal credit.",
  },
  {
    title: "Step 1 — Macro Context (Global Findex 2025 & IMF)",
    body: "Explore verified Global Findex 2025 survey benchmarks. Use the region and income-group filters and the economy search to see the formal vs. total borrowing gap across LMICs (24% formal vs. 59% any borrowing).",
  },
  {
    title: "Step 2 — Live Dual-Scorer & TreeSHAP",
    body: "Pick one of 3 merchant presets, edit the cash-flow and consumption inputs, and the engine scores live: a pathway routing banner, two animated gauges, and an exact TreeSHAP attribution chart explain every number.",
  },
  {
    title: "Step 3 — Waste-Linked Credit Simulator",
    body: "Drag the sliders to cut recoverable waste and stabilize cash flow. Watch formal credit readiness and emergency runway lift — every projection is clearly tagged SIMULATED with its stated assumptions.",
  },
  {
    title: "Step 4 — Saved Assessments & Model Proof",
    body: "Persist merchant runs to SQLite, reload or delete them anytime, and inspect the verified 80/20 model proof: Isotonic calibration, ROC-AUC, PR-AUC, and R\u00B2 diagnostic charts.",
  },
];

const STORAGE_KEY = "fincycle_tour_completed";

export function tourCompleted(): boolean {
  return localStorage.getItem(STORAGE_KEY) === "true";
}

export function markTourCompleted(): void {
  localStorage.setItem(STORAGE_KEY, "true");
}

export function TourOverlay({
  stepIndex,
  onNext,
  onBack,
  onSkip,
  onFinish,
}: {
  stepIndex: number;
  onNext: () => void;
  onBack: () => void;
  onSkip: () => void;
  onFinish: () => void;
}) {
  const step = TOUR_STEPS[stepIndex];
  const isLast = stepIndex === TOUR_STEPS.length - 1;
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onSkip();
      if (e.key === "ArrowRight" && !isLast) onNext();
      if (e.key === "ArrowLeft" && stepIndex > 0) onBack();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [stepIndex, isLast, onNext, onBack, onSkip]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/40 p-4 sm:items-center"
      onClick={onSkip}
      role="dialog"
      aria-modal="true"
      aria-label="Guided tour"
    >
      <div
        ref={cardRef}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl animate-pop-in"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2">
            <span className="tnum rounded-full bg-teal-50 px-2.5 py-0.5 text-xs font-bold text-teal-800 ring-1 ring-teal-200">
              {stepIndex + 1} / {TOUR_STEPS.length}
            </span>
            <h3 className="text-base font-bold text-slate-900">{step.title}</h3>
          </div>
          <button onClick={onSkip} aria-label="Skip tour" className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600">
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-3 text-sm leading-relaxed text-slate-600">{step.body}</p>

        <div className="mt-5 flex items-center justify-between">
          <button onClick={onSkip} className="text-xs font-semibold text-slate-400 hover:text-slate-600">
            Skip
          </button>
          <div className="flex items-center gap-2">
            {stepIndex > 0 && (
              <button
                onClick={onBack}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-semibold text-slate-600 hover:bg-slate-50"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Back
              </button>
            )}
            {!isLast ? (
              <button
                onClick={onNext}
                className="inline-flex items-center gap-1 rounded-lg bg-teal-700 px-4 py-1.5 text-sm font-semibold text-white hover:bg-teal-800"
              >
                Next <ArrowRight className="h-3.5 w-3.5" />
              </button>
            ) : (
              <button
                onClick={onFinish}
                className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-1.5 text-sm font-semibold text-white hover:bg-teal-800"
              >
                <CheckCircle2 className="h-4 w-4" /> Finish &amp; Explore
              </button>
            )}
          </div>
        </div>

        <div className="mt-4 flex gap-1.5">
          {TOUR_STEPS.map((_, i) => (
            <div key={i} className={`h-1 flex-1 rounded-full ${i <= stepIndex ? "bg-teal-600" : "bg-slate-200"}`} />
          ))}
        </div>
      </div>
    </div>
  );
}

export const SLIDER_DEBOUNCE_MS = 250;

export const TABS = [
  { id: "macro", label: "1. Macro Context" },
  { id: "scorer", label: "2. Dual Scorer & SHAP" },
  { id: "simulator", label: "3. Impact Simulator" },
  { id: "history", label: "4. History & Proof" },
] as const;

export type TabId = (typeof TABS)[number]["id"];

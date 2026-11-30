export interface HealthResponse {
  status: string;
  models_loaded: boolean;
  database: string;
  credit_model_family: string;
  credit_calibration: string;
  sdg12_model_family: string;
}

export interface MacroRow {
  iso3: string;
  economy: string;
  region: string;
  income_group: string;
  year: number;
  has_account_pct: number;
  digital_payment_pct: number;
  saved_formally_pct: number;
  borrowed_formal_pct: number;
  borrowed_any_pct: number;
  owns_mobile_phone_pct: number;
  internet_use_pct: number;
  digital_merchant_payment_pct: number;
  emergency_resilience_pct: number;
  two_month_buffer_pct: number;
  phone_password_pct: number;
  inflation_cpi_pct: number;
  lending_rate_pct: number;
  informal_credit_gap_pct: number;
  formal_share_of_borrowers_pct: number;
  cash_flow_credit_readiness_index: number;
  source_note: string;
}

export interface MacroResponse {
  count: number;
  regions: string[];
  income_groups: string[];
  benchmarks: MacroRow[];
  rows: MacroRow[];
}

export type CreditInput = Record<string, string | number>;
export type ConsumptionInput = Record<string, string | number>;

export interface Preset {
  label: string;
  summary?: string;
  description?: string;
  credit: CreditInput;
  consumption: ConsumptionInput;
}

export interface PresetsResponse {
  presets: Record<string, Preset>;
  credit_options: Record<string, string[]>;
  sdg12_options: Record<string, string[]>;
  credit_defaults: Record<string, string | number>;
  sdg12_defaults: Record<string, string | number>;
  credit_bounds: Record<string, { min: number; max: number; median?: number }>;
  sdg12_bounds: Record<string, { min: number; max: number; median?: number }>;
}

export interface ShapDriver {
  feature: string;
  label: string;
  value: string | number;
  shap_impact: number;
  direction: "positive" | "negative";
}

export interface WasteCategory {
  category: string;
  share_pct: number;
  estimated_monthly_waste: number;
}

export interface ScoreResponse {
  formal_credit_readiness_pct: number;
  risk_tier: string;
  recommended_pathway: string;
  sdg12_efficiency_score: number;
  predicted_monthly_waste_savings: number;
  predicted_annual_waste_savings: number;
  waste_pct_of_income: number;
  emergency_runway_months: number;
  expense_to_income_pct: number;
  category_waste_breakdown: WasteCategory[];
  shap_drivers: ShapDriver[];
  model_families: { credit: string; credit_calibration: string; sdg12: string };
  saved_assessment_id?: number;
}

export interface SimOutcome {
  waste_cut_pct: number;
  cashflow_stabilization_pct: number;
  horizon_months: number;
  credit_readiness_pct: number;
  credit_uplift_pts: number;
  sdg12_efficiency_score: number;
  emergency_runway_months: number;
  runway_gain_months: number;
  monthly_waste_avoided: number;
  annual_waste_avoided: number;
  projected_remaining_monthly_waste: number;
  recommended_pathway: string;
  risk_tier: string;
}

export interface SimulateResponse {
  simulated: boolean;
  assumptions: string[];
  baseline: ScoreResponse;
  simulated_outcome: SimOutcome;
  kpi_ranges: { low: SimOutcome; base: SimOutcome; high: SimOutcome };
}

export interface AssessmentItem {
  id: number;
  created_at: string;
  profile_label: string;
  formal_credit_readiness_pct: number;
  sdg12_efficiency_score: number;
  predicted_monthly_waste: number;
  risk_tier: string;
  recommended_pathway: string;
  credit: CreditInput;
  consumption: ConsumptionInput;
  result: ScoreResponse;
}

export interface AssessmentsResponse {
  count: number;
  items: AssessmentItem[];
}

export interface CreditMetrics {
  accuracy: number;
  roc_auc: number;
  pr_auc: number;
  f1_score: number;
  brier_score: number;
  ece: number;
  champion_model: string;
  calibration_method: string;
  train_rows: number;
  test_rows: number;
  split: string;
  positive_rate?: number;
  benchmarks?: Record<string, Record<string, number>>;
  calibration_comparison?: Record<string, Record<string, number>>;
}

export interface Sdg12Metrics {
  r2_score: number;
  mae: number;
  rmse: number;
  champion_model: string;
  train_rows: number;
  test_rows: number;
  split: string;
  median_monthly_waste?: number;
  mean_waste_to_income_pct?: number;
  benchmarks?: Record<string, Record<string, number>>;
}

export interface MetricsResponse {
  credit_model: CreditMetrics;
  sdg12_model: Sdg12Metrics;
  graph_urls: string[];
  transparency_notes: string[];
}

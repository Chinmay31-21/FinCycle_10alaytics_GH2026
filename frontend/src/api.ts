const STORAGE_KEY = "fincycle_api_base";

export function getApiBase(): string {
  const override = localStorage.getItem(STORAGE_KEY);
  if (override !== null) return override.replace(/\/+$/, "");
  const env = (import.meta.env.VITE_API_BASE as string | undefined) || "http://127.0.0.1:8000";
  return env.replace(/\/+$/, "");
}

export function setApiBase(value: string): void {
  localStorage.setItem(STORAGE_KEY, value.trim().replace(/\/+$/, ""));
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function fetchJson<T>(path: string, options?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${getApiBase()}${path}`, options);
  } catch {
    throw new ApiError(`Cannot reach the FinCycle backend at ${getApiBase()}`, 0);
  }
  if (!res.ok) {
    let detail = `HTTP ${res.status}`;
    try {
      const body = await res.json();
      if (body?.detail) detail = typeof body.detail === "string" ? body.detail : JSON.stringify(body.detail);
    } catch {
      /* keep HTTP status detail */
    }
    throw new ApiError(detail, res.status);
  }
  return res.json() as Promise<T>;
}

function postBody(body: unknown): RequestInit {
  return {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  };
}

import type {
  AssessmentsResponse,
  HealthResponse,
  MacroResponse,
  MetricsResponse,
  PresetsResponse,
  ScoreResponse,
  SimulateResponse,
  CreditInput,
  ConsumptionInput,
} from "./types";

export function getHealth() {
  return fetchJson<HealthResponse>("/api/health");
}

export function getMacro(region?: string, incomeGroup?: string) {
  const params = new URLSearchParams();
  if (region) params.set("region", region);
  if (incomeGroup) params.set("income_group", incomeGroup);
  const q = params.toString();
  return fetchJson<MacroResponse>(`/api/macro${q ? `?${q}` : ""}`);
}

export function getPresets() {
  return fetchJson<PresetsResponse>("/api/presets");
}

export function postScore(credit: CreditInput, consumption: ConsumptionInput, profileLabel: string, saveHistory: boolean) {
  return fetchJson<ScoreResponse>(
    "/api/score",
    postBody({ credit, consumption, profile_label: profileLabel, save_history: saveHistory })
  );
}

export function postSimulate(
  credit: CreditInput,
  consumption: ConsumptionInput,
  wasteCutPct: number,
  stabilizationPct: number,
  horizonMonths: number
) {
  return fetchJson<SimulateResponse>(
    "/api/simulate",
    postBody({ credit, consumption, waste_cut_pct: wasteCutPct, cashflow_stabilization_pct: stabilizationPct, horizon_months: horizonMonths })
  );
}

export function getAssessments() {
  return fetchJson<AssessmentsResponse>("/api/assessments");
}

export function deleteAssessment(id: number) {
  return fetchJson<{ deleted: boolean; id: number }>(`/api/assessments/${id}`, { method: "DELETE" });
}

export function getMetrics() {
  return fetchJson<MetricsResponse>("/api/metrics");
}

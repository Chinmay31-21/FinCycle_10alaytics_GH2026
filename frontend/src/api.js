const STORAGE_KEY = "fincycle_api_base";

export function getApiBase() {
  const override = typeof window !== "undefined" ? window.localStorage.getItem(STORAGE_KEY) : null;
  if (override !== null && override.trim() !== "") {
    return override.trim().replace(/\/+$/, "");
  }
  const envBase = import.meta.env.VITE_API_BASE || "";
  return envBase.trim().replace(/\/+$/, "");
}

export function setApiBase(url) {
  if (typeof window === "undefined") return;
  const cleaned = (url || "").trim().replace(/\/+$/, "");
  if (!cleaned) {
    window.localStorage.removeItem(STORAGE_KEY);
  } else {
    window.localStorage.setItem(STORAGE_KEY, cleaned);
  }
}

export async function fetchJson(path, options = undefined) {
  const base = getApiBase();
  const res = await fetch(`${base}${path}`, options);
  if (!res.ok) {
    const body = await res.text();
    throw new Error(body || `HTTP ${res.status}`);
  }
  return res.json();
}

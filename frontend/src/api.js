const API_STORAGE_KEY = "fincycle_api_base";
const TOKEN_STORAGE_KEY = "fincycle_auth_token";

export function getApiBase() {
  const override = typeof window !== "undefined" ? window.localStorage.getItem(API_STORAGE_KEY) : null;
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
    window.localStorage.removeItem(API_STORAGE_KEY);
  } else {
    window.localStorage.setItem(API_STORAGE_KEY, cleaned);
  }
}

export function getAuthToken() {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setAuthToken(token) {
  if (typeof window === "undefined") return;
  if (!token) {
    window.localStorage.removeItem(TOKEN_STORAGE_KEY);
  } else {
    window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
  }
}

export async function fetchJson(path, options = undefined) {
  const base = getApiBase();
  const token = getAuthToken();
  const headers = {
    ...(options?.headers || {}),
  };
  if (token && !headers.Authorization) {
    headers.Authorization = `Bearer ${token}`;
  }
  const res = await fetch(`${base}${path}`, {
    ...options,
    headers,
  });
  if (!res.ok) {
    let detail = `HTTP ${res.status}`;
    const bodyText = await res.text();
    try {
      const parsed = JSON.parse(bodyText);
      if (parsed?.detail) {
        detail = typeof parsed.detail === "string" ? parsed.detail : JSON.stringify(parsed.detail);
      }
    } catch {
      if (bodyText) detail = bodyText;
    }
    throw new Error(detail);
  }
  return res.json();
}

import { AlertTriangle, BadgeCheck, CircleCheck, CircleX, X } from "lucide-react";

export function SimBadge() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[0.68rem] font-bold uppercase tracking-wide text-amber-800 ring-1 ring-amber-300">
      <AlertTriangle className="h-3 w-3" aria-hidden />
      Simulated
    </span>
  );
}

export function riskColors(riskTier: string): { banner: string; text: string; chip: string } {
  if (riskTier.startsWith("Low Risk")) {
    return { banner: "bg-emerald-50 border-emerald-300", text: "text-emerald-900", chip: "bg-emerald-100 text-emerald-800" };
  }
  if (riskTier.startsWith("Moderate Risk")) {
    return { banner: "bg-amber-50 border-amber-300", text: "text-amber-900", chip: "bg-amber-100 text-amber-800" };
  }
  return { banner: "bg-red-50 border-red-300", text: "text-red-900", chip: "bg-red-100 text-red-800" };
}

export function PathwayBanner({
  riskTier,
  pathway,
  simulated = false,
}: {
  riskTier: string;
  pathway: string;
  simulated?: boolean;
}) {
  const c = riskColors(riskTier);
  return (
    <div className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-5 py-4 ${c.banner} animate-fade-in`}>
      <div className="flex flex-wrap items-center gap-3">
        <span className={`rounded-full px-3 py-1 text-xs font-bold ${c.chip}`}>{riskTier}</span>
        <span className={`text-sm font-semibold ${c.text}`}>{pathway}</span>
      </div>
      {simulated && <SimBadge />}
    </div>
  );
}

export function KpiCard({
  label,
  value,
  sub,
  accent = "slate",
}: {
  label: string;
  value: string;
  sub?: string;
  accent?: "teal" | "sky" | "amber" | "slate";
}) {
  const accents: Record<string, string> = {
    teal: "text-teal-700",
    sky: "text-sky-700",
    amber: "text-amber-700",
    slate: "text-slate-900",
  };
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-card transition-shadow hover:shadow-md">
      <div className="text-[0.72rem] font-semibold uppercase tracking-wide text-slate-500">{label}</div>
      <div className={`tnum mt-1 text-2xl font-bold ${accents[accent]}`}>{value}</div>
      {sub && <div className="mt-0.5 text-xs text-slate-500">{sub}</div>}
    </div>
  );
}

function gaugeStrokeColor(score: number): string {
  if (score >= 60) return "#10b981";
  if (score >= 40) return "#d97706";
  return "#dc2626";
}

export function RadialGauge({
  title,
  subtitle,
  value,
  max = 100,
  unit,
  color,
}: {
  title: string;
  subtitle?: string;
  value: number;
  max?: number;
  unit: string;
  color?: string;
}) {
  const clamped = Math.max(0, Math.min(max, value));
  const frac = clamped / max;
  const radius = 80;
  const circumference = Math.PI * radius; // semi-circle
  const offset = circumference * (1 - frac);
  const stroke = color || gaugeStrokeColor(clamped);
  return (
    <div className="flex flex-col items-center rounded-xl border border-slate-200 bg-white p-4 shadow-card">
      <div className="text-[0.72rem] font-semibold uppercase tracking-wide text-slate-500">{title}</div>
      <svg viewBox="0 0 200 110" className="mt-1 w-full max-w-[220px]">
        <path d="M 20 100 A 80 80 0 0 1 180 100" fill="none" stroke="#e2e8f0" strokeWidth="14" strokeLinecap="round" />
        <path
          className="gauge-arc"
          d="M 20 100 A 80 80 0 0 1 180 100"
          fill="none"
          stroke={stroke}
          strokeWidth="14"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
        />
        <text x="100" y="88" textAnchor="middle" className="tnum fill-slate-900 text-[26px] font-bold">
          {clamped.toLocaleString(undefined, { maximumFractionDigits: 1 })}
          <tspan className="fill-slate-500 text-[13px]">{unit}</tspan>
        </text>
      </svg>
      {subtitle && <div className="text-center text-xs text-slate-500">{subtitle}</div>}
    </div>
  );
}

export function OfflineBanner({ onOpenSettings }: { onOpenSettings: () => void }) {
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900 animate-fade-in">
      <div className="flex items-center gap-2">
        <CircleX className="h-5 w-5 shrink-0 text-red-600" aria-hidden />
        <span>
          Backend unreachable. Start it locally with <code className="rounded bg-red-100 px-1">uvicorn backend.main:app --port 8000</code> or paste an
          ngrok/Render HTTPS URL in API Settings.
        </span>
      </div>
      <div className="flex items-center gap-2">
        <button
          onClick={onOpenSettings}
          className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700"
        >
          Open API Settings
        </button>
        <button onClick={onOpenSettings} aria-label="Dismiss" className="p-1 text-red-500 hover:text-red-700">
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

export function StatusPill({ state, label }: { state: "ok" | "error" | "checking"; label: string }) {
  const map = {
    ok: { cls: "bg-emerald-100 text-emerald-800 ring-emerald-300", icon: <CircleCheck className="h-3.5 w-3.5" /> },
    error: { cls: "bg-red-100 text-red-800 ring-red-300", icon: <CircleX className="h-3.5 w-3.5" /> },
    checking: { cls: "bg-slate-100 text-slate-600 ring-slate-300", icon: <BadgeCheck className="h-3.5 w-3.5" /> },
  } as const;
  const { cls, icon } = map[state];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ring-1 ${cls}`}>
      {icon}
      {label}
    </span>
  );
}

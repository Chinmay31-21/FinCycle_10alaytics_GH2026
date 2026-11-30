import React from "react";

export default function RadialGauge({
  value = 0,
  max = 100,
  label,
  sublabel,
  unit = "%",
  color = "#3b82f6",
  glow = "rgba(59, 130, 246, 0.45)",
}) {
  const clamped = Math.max(0, Math.min(max, Number(value) || 0));
  const pct = clamped / max;

  const r = 72;
  const circumference = Math.PI * r;
  const dashOffset = circumference * (1 - pct);
  const gradId = `grad-${label.replace(/\s+/g, "-")}`;

  return (
    <div className="gauge-card">
      <svg viewBox="0 0 180 108" className="gauge-svg" aria-label={label}>
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor={color} stopOpacity="0.78" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0.98" />
          </linearGradient>
        </defs>
        <path
          d="M 18 92 A 72 72 0 0 1 162 92"
          fill="none"
          stroke="rgba(255, 255, 255, 0.1)"
          strokeWidth="14"
          strokeLinecap="round"
        />
        <path
          d="M 18 92 A 72 72 0 0 1 162 92"
          fill="none"
          stroke={`url(#${gradId})`}
          strokeWidth="14"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          style={{
            transition: "stroke-dashoffset 0.55s cubic-bezier(0.22, 1, 0.36, 1)",
            filter: `drop-shadow(0 0 8px ${glow})`,
          }}
        />
        <text x="90" y="74" textAnchor="middle" className="gauge-value">
          {unit === "%" ? `${clamped.toFixed(1)}%` : clamped.toFixed(1)}
        </text>
        <text x="90" y="94" textAnchor="middle" className="gauge-unit">
          {unit === "%" ? "Calibrated Readiness" : "of 100 SDG 12 Index"}
        </text>
      </svg>
      <div className="gauge-meta">
        <div className="gauge-label">{label}</div>
        {sublabel && <div className="gauge-sub">{sublabel}</div>}
      </div>
    </div>
  );
}

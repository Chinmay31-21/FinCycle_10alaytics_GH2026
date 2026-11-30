import React from "react";

export default function RadialGauge({
  value = 0,
  max = 100,
  label,
  sublabel,
  unit = "%",
  color = "#0f766e",
}) {
  const clamped = Math.max(0, Math.min(max, Number(value) || 0));
  const pct = clamped / max;

  // Semi-circle path from (-72, 0) to (+72, 0) with radius 72
  const r = 72;
  const circumference = Math.PI * r;
  const dashOffset = circumference * (1 - pct);

  return (
    <div className="gauge-card">
      <svg viewBox="0 0 180 108" className="gauge-svg" aria-label={label}>
        <defs>
          <linearGradient id={`grad-${label.replace(/\s+/g, "-")}`} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor={color} stopOpacity="0.82" />
            <stop offset="100%" stopColor={color} stopOpacity="1" />
          </linearGradient>
        </defs>
        <path
          d="M 18 92 A 72 72 0 0 1 162 92"
          fill="none"
          stroke="#e2e8f0"
          strokeWidth="14"
          strokeLinecap="round"
        />
        <path
          d="M 18 92 A 72 72 0 0 1 162 92"
          fill="none"
          stroke={`url(#grad-${label.replace(/\s+/g, "-")})`}
          strokeWidth="14"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          style={{ transition: "stroke-dashoffset 0.55s cubic-bezier(0.22, 1, 0.36, 1)" }}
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

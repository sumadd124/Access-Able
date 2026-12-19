import React from "react";
import { getScoreTier } from "../types";

interface ScoreGaugeProps {
  label: string;
  score: number;
  subtitle?: string;
}

const TIER_STYLES = {
  emerald: {
    stroke: "#059669",
    track: "#DCFCE7",
    text: "text-emerald-800",
    badgeBg: "bg-emerald-50 border-emerald-200 text-emerald-800",
    tierLabel: "Strong",
  },
  amber: {
    stroke: "#D97706",
    track: "#FEF3C7",
    text: "text-amber-800",
    badgeBg: "bg-amber-50 border-amber-200 text-amber-800",
    tierLabel: "Mixed",
  },
  rose: {
    stroke: "#E11D48",
    track: "#FFE4E6",
    text: "text-rose-800",
    badgeBg: "bg-rose-50 border-rose-200 text-rose-800",
    tierLabel: "Caution",
  },
};

export const ScoreGauge: React.FC<ScoreGaugeProps> = ({
  label,
  score,
  subtitle,
}) => {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const tier = getScoreTier(clamped);
  const styles = TIER_STYLES[tier];

  const size = 84;
  const strokeWidth = 7;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (clamped / 100) * circumference;

  return (
    <div className="flex flex-col items-center rounded-xl border border-border bg-white px-3 py-3.5 shadow-[0_1px_2px_rgba(20,54,41,0.04)]">
      <div className="relative flex items-center justify-center">
        <svg width={size} height={size} className="-rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={styles.track}
            strokeWidth={strokeWidth}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={styles.stroke}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            className="transition-all duration-500 ease-out"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className={`font-mono text-xl font-bold leading-none ${styles.text}`}>
            {clamped}
          </span>
          <span className="mt-0.5 font-mono text-[10px] text-muted">/100</span>
        </div>
      </div>

      <div className="mt-2.5 text-center">
        <p className="text-xs font-semibold tracking-tight text-ink">{label}</p>
        <span
          className={`mt-1 inline-block rounded-full border px-2 py-0.5 text-[10px] font-medium ${styles.badgeBg}`}
        >
          {subtitle ?? styles.tierLabel}
        </span>
      </div>
    </div>
  );
};

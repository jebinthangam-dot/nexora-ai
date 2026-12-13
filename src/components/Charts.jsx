import React, { useState } from 'react';

const PALETTE = [
  { stroke: '#10b981', fill: 'rgba(16, 185, 129, 0.22)', bg: 'bg-emerald-500', text: 'text-emerald-300' },
  { stroke: '#2dd4bf', fill: 'rgba(45, 212, 191, 0.20)', bg: 'bg-teal-400', text: 'text-teal-300' },
  { stroke: '#f59e0b', fill: 'rgba(245, 158, 11, 0.20)', bg: 'bg-amber-400', text: 'text-amber-300' },
  { stroke: '#38bdf8', fill: 'rgba(56, 189, 248, 0.20)', bg: 'bg-sky-400', text: 'text-sky-300' },
  { stroke: '#fb7185', fill: 'rgba(251, 113, 133, 0.20)', bg: 'bg-rose-400', text: 'text-rose-300' },
];

const SEGMENT_COLORS = [
  '#10b981',
  '#14b8a6',
  '#f59e0b',
  '#38bdf8',
  '#fb7185',
  '#34d399',
  '#fbbf24',
];

/**
 * Animated Radial Score Ring SVG
 */
export function ScoreRing({ score = 0, size = 84, strokeWidth = 7, color = '#10b981', label = '/ 100' }) {
  const clamped = Math.max(0, Math.min(100, Number(score) || 0));
  const r = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * r;
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div className="relative inline-flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="rgba(255,255,255,0.16)"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 500ms cubic-bezier(0.22, 1, 0.36, 1)' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-lg font-extrabold leading-none text-white">{clamped}</span>
        <span className="text-[10px] text-slate-300">{label}</span>
      </div>
    </div>
  );
}

/**
 * Multi-Criteria SVG Radar / Spider Chart (Dark-Theme Responsive)
 */
export function RadarComparisonChart({ criteria, alternatives }) {
  const [hoveredAlt, setHoveredAlt] = useState(null);

  if (!criteria?.length || !alternatives?.length) return null;

  const size = 340;
  const cx = size / 2;
  const cy = size / 2;
  const radius = 98;
  const levels = [25, 50, 75, 100];
  const count = criteria.length;

  const getPoint = (index, value) => {
    const angle = (Math.PI * 2 * index) / count - Math.PI / 2;
    const r = (Math.max(0, Math.min(100, value)) / 100) * radius;
    return {
      x: cx + r * Math.cos(angle),
      y: cy + r * Math.sin(angle),
    };
  };

  return (
    <div className="flex flex-col items-center w-full">
      <div className="w-full max-w-[340px] px-2">
        <svg viewBox={`0 0 ${size} ${size}`} className="w-full h-auto overflow-visible">
          {levels.map((lvl) => {
            const pts = criteria
              .map((_, idx) => {
                const p = getPoint(idx, lvl);
                return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
              })
              .join(' ');
            return (
              <polygon
                key={lvl}
                points={pts}
                fill="none"
                stroke="#334155"
                strokeWidth="1"
                strokeDasharray={lvl === 100 ? undefined : '3 3'}
              />
            );
          })}

          {criteria.map((c, idx) => {
            const end = getPoint(idx, 100);
            const labelPos = getPoint(idx, 124);
            const shortLabel = c.label.length > 16 ? c.label.split('&')[0].trim().slice(0, 16) : c.label;
            return (
              <g key={c.key}>
                <line x1={cx} y1={cy} x2={end.x} y2={end.y} stroke="#475569" strokeWidth="1" />
                <text
                  x={labelPos.x}
                  y={labelPos.y}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  className="fill-slate-300 text-[10px] font-medium"
                >
                  {shortLabel}
                </text>
              </g>
            );
          })}

          {alternatives.map((alt, altIdx) => {
            const color = PALETTE[altIdx % PALETTE.length];
            const isDimmed = hoveredAlt !== null && hoveredAlt !== alt.name;
            const pts = criteria
              .map((c, idx) => {
                const val = alt.breakdown?.[c.key]?.rawScore ?? alt.scores?.[c.key] ?? 0;
                const p = getPoint(idx, val);
                return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
              })
              .join(' ');

            return (
              <g
                key={alt.name}
                style={{ opacity: isDimmed ? 0.22 : 1, transition: 'opacity 150ms ease' }}
              >
                <polygon
                  points={pts}
                  fill={color.fill}
                  stroke={color.stroke}
                  strokeWidth="2.2"
                />
                {criteria.map((c, idx) => {
                  const val = alt.breakdown?.[c.key]?.rawScore ?? alt.scores?.[c.key] ?? 0;
                  const p = getPoint(idx, val);
                  return (
                    <circle
                      key={`${alt.name}-${c.key}`}
                      cx={p.x}
                      cy={p.y}
                      r="3.2"
                      fill={color.stroke}
                      stroke="#0f172a"
                      strokeWidth="1.4"
                    >
                      <title>{`${alt.name} — ${c.label}: ${val}/100`}</title>
                    </circle>
                  );
                })}
              </g>
            );
          })}
        </svg>
      </div>

      <div className="mt-3 flex flex-wrap justify-center gap-2">
        {alternatives.map((alt, idx) => {
          const color = PALETTE[idx % PALETTE.length];
          return (
            <button
              key={alt.name}
              type="button"
              onMouseEnter={() => setHoveredAlt(alt.name)}
              onMouseLeave={() => setHoveredAlt(null)}
              onClick={() => setHoveredAlt((prev) => (prev === alt.name ? null : alt.name))}
              className="inline-flex min-h-[32px] items-center gap-1.5 rounded-full border border-slate-700 bg-slate-900 px-3 py-1 text-xs font-medium text-slate-200 hover:border-slate-500 cursor-pointer"
            >
              <span className={`h-2.5 w-2.5 rounded-full ${color.bg}`} />
              <span className="max-w-[140px] truncate">{alt.name}</span>
              <span className="font-bold text-white">({alt.weightedScore})</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Stacked Weighted Contribution Bar Chart
 */
export function WeightedContributionChart({ criteria, alternatives }) {
  if (!criteria?.length || !alternatives?.length) return null;

  return (
    <div className="space-y-4">
      <div className="space-y-3">
        {alternatives.map((alt) => (
          <div key={alt.name} className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 font-semibold text-slate-200 min-w-0">
                <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-[10px] font-bold text-white">
                  #{alt.rank}
                </span>
                <span className="truncate">{alt.name}</span>
              </div>
              <span className="font-bold text-cyan-300 shrink-0">{alt.weightedScore} / 100</span>
            </div>

            <div className="flex h-6 w-full overflow-hidden rounded-lg bg-slate-950 ring-1 ring-slate-800">
              {criteria.map((c, cIdx) => {
                const contrib = alt.breakdown?.[c.key]?.weightedContribution ?? 0;
                const raw = alt.breakdown?.[c.key]?.rawScore ?? 0;
                return (
                  <div
                    key={c.key}
                    style={{
                      width: `${Math.max(0, contrib)}%`,
                      backgroundColor: SEGMENT_COLORS[cIdx % SEGMENT_COLORS.length],
                    }}
                    title={`${c.label}: ${raw}/100 × ${c.weightPercent}% weight = +${contrib.toFixed(1)} pts`}
                    className="flex items-center justify-center text-[10px] font-semibold text-white/95 transition-all duration-300"
                  >
                    {contrib >= 9 ? contrib.toFixed(0) : ''}
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-x-4 gap-y-1.5 pt-2.5 border-t border-slate-800">
        {criteria.map((c, idx) => (
          <div key={c.key} className="flex items-center gap-1.5 text-xs text-slate-300">
            <span
              className="h-2.5 w-2.5 rounded-xs shrink-0"
              style={{ backgroundColor: SEGMENT_COLORS[idx % SEGMENT_COLORS.length] }}
            />
            <span>{c.label}</span>
            <span className="text-slate-400">({c.weightPercent}%)</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Grouped Criterion Score Bars (Raw 0-100 comparison per criterion)
 */
export function CriterionBarChart({ criteria, alternatives }) {
  if (!criteria?.length || !alternatives?.length) return null;

  return (
    <div className="space-y-4">
      {criteria.map((c) => (
        <div key={c.key} className="space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-slate-200">{c.label}</span>
            <span className="text-slate-400">Weight {c.weight}/10 ({c.weightPercent}%)</span>
          </div>
          <div className="space-y-1.5">
            {alternatives.map((alt, idx) => {
              const score = alt.breakdown?.[c.key]?.rawScore ?? alt.scores?.[c.key] ?? 0;
              const color = PALETTE[idx % PALETTE.length];
              return (
                <div key={`${c.key}-${alt.name}`} className="flex items-center gap-2.5 text-xs">
                  <span className="w-24 sm:w-32 truncate text-slate-300" title={alt.name}>
                    {alt.name}
                  </span>
                  <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-950 ring-1 ring-slate-800">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{ width: `${score}%`, backgroundColor: color.stroke }}
                    />
                  </div>
                  <span className="w-9 text-right font-semibold text-slate-100">{score}</span>
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

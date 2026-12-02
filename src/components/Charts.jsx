import React, { useState } from 'react';

const PALETTE = [
  { stroke: '#a855f7', fill: 'rgba(168, 85, 247, 0.20)', bg: 'bg-purple-600', text: 'text-purple-600' },
  { stroke: '#06b6d4', fill: 'rgba(6, 182, 212, 0.20)', bg: 'bg-cyan-500', text: 'text-cyan-600' },
  { stroke: '#4f46e5', fill: 'rgba(79, 70, 229, 0.18)', bg: 'bg-indigo-600', text: 'text-indigo-600' },
  { stroke: '#10b981', fill: 'rgba(16, 185, 129, 0.18)', bg: 'bg-emerald-500', text: 'text-emerald-600' },
  { stroke: '#f59e0b', fill: 'rgba(245, 158, 11, 0.18)', bg: 'bg-amber-500', text: 'text-amber-600' },
];

const SEGMENT_COLORS = [
  '#a855f7',
  '#06b6d4',
  '#4f46e5',
  '#10b981',
  '#ec4899',
  '#f59e0b',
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
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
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
        <span className="text-[9px] text-slate-300">{label}</span>
      </div>
    </div>
  );
}

/**
 * Multi-Criteria SVG Radar / Spider Chart
 */
export function RadarComparisonChart({ criteria, alternatives }) {
  const [hoveredAlt, setHoveredAlt] = useState(null);

  if (!criteria?.length || !alternatives?.length) return null;

  const size = 340;
  const cx = size / 2;
  const cy = size / 2;
  const radius = 108;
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
    <div className="flex flex-col items-center">
      <svg viewBox={`0 0 ${size} ${size}`} className="w-full max-w-[340px] overflow-visible">
        {/* Concentric grid rings */}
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
              stroke="#e2e8f0"
              strokeWidth="1"
              strokeDasharray={lvl === 100 ? undefined : '3 3'}
            />
          );
        })}

        {/* Axis lines & labels */}
        {criteria.map((c, idx) => {
          const end = getPoint(idx, 100);
          const labelPos = getPoint(idx, 123);
          const shortLabel = c.label.length > 18 ? c.label.split('&')[0].trim() : c.label;
          return (
            <g key={c.key}>
              <line x1={cx} y1={cy} x2={end.x} y2={end.y} stroke="#cbd5e1" strokeWidth="1" />
              <text
                x={labelPos.x}
                y={labelPos.y}
                textAnchor="middle"
                dominantBaseline="middle"
                className="fill-slate-600 text-[10px] font-medium"
              >
                {shortLabel}
              </text>
            </g>
          );
        })}

        {/* Alternative polygons */}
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
                    stroke="#ffffff"
                    strokeWidth="1.2"
                  >
                    <title>{`${alt.name} — ${c.label}: ${val}/100`}</title>
                  </circle>
                );
              })}
            </g>
          );
        })}
      </svg>

      {/* Interactive Legend */}
      <div className="mt-2 flex flex-wrap justify-center gap-3">
        {alternatives.map((alt, idx) => {
          const color = PALETTE[idx % PALETTE.length];
          return (
            <button
              key={alt.name}
              type="button"
              onMouseEnter={() => setHoveredAlt(alt.name)}
              onMouseLeave={() => setHoveredAlt(null)}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 shadow-xs hover:border-slate-300"
            >
              <span className={`h-2.5 w-2.5 rounded-full ${color.bg}`} />
              <span>{alt.name}</span>
              <span className="font-semibold text-slate-900">({alt.weightedScore})</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Stacked Weighted Contribution Bar Chart
 * Shows exactly how much each weighted criterion contributes to the total score (0-100).
 */
export function WeightedContributionChart({ criteria, alternatives }) {
  if (!criteria?.length || !alternatives?.length) return null;

  return (
    <div className="space-y-4">
      <div className="space-y-3">
        {alternatives.map((alt) => (
          <div key={alt.name} className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <div className="flex items-center gap-2 font-semibold text-slate-800">
                <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-slate-900 text-[10px] font-bold text-white">
                  #{alt.rank}
                </span>
                <span>{alt.name}</span>
              </div>
              <span className="font-bold text-indigo-700">{alt.weightedScore} / 100</span>
            </div>

            <div className="flex h-6 w-full overflow-hidden rounded-lg bg-slate-100 ring-1 ring-slate-200">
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

      {/* Criterion color key */}
      <div className="flex flex-wrap gap-x-4 gap-y-1.5 pt-2 border-t border-slate-100">
        {criteria.map((c, idx) => (
          <div key={c.key} className="flex items-center gap-1.5 text-xs text-slate-600">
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
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-slate-700">{c.label}</span>
            <span className="text-slate-400">Weight {c.weight}/10 ({c.weightPercent}%)</span>
          </div>
          <div className="space-y-1">
            {alternatives.map((alt, idx) => {
              const score = alt.breakdown?.[c.key]?.rawScore ?? alt.scores?.[c.key] ?? 0;
              const color = PALETTE[idx % PALETTE.length];
              return (
                <div key={`${c.key}-${alt.name}`} className="flex items-center gap-2 text-xs">
                  <span className="w-28 truncate text-slate-600" title={alt.name}>
                    {alt.name}
                  </span>
                  <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{ width: `${score}%`, backgroundColor: color.stroke }}
                    />
                  </div>
                  <span className="w-8 text-right font-semibold text-slate-800">{score}</span>
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

import React, { useState, useEffect } from 'react';
import {
  Trophy,
  Star,
  CheckCircle2,
  XCircle,
  ShieldAlert,
  Sparkles,
  Sliders,
  Download,
  Copy,
  Printer,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  Cpu,
  Check,
  UserCheck,
  HelpCircle,
  Bookmark,
  StickyNote,
} from 'lucide-react';
import {
  RadarComparisonChart,
  WeightedContributionChart,
  CriterionBarChart,
  ScoreRing,
} from './Charts.jsx';
import { api } from '../api.js';

export function ComparisonDashboard({
  analysis,
  onReweight,
  onUpdateProfile,
  onMetaUpdated,
  isReweighting,
  onNewDecision,
}) {
  const [showTrace, setShowTrace] = useState(false);
  const [showPersonalize, setShowPersonalize] = useState(false);
  const [profileDraft, setProfileDraft] = useState({});
  const [noteDraft, setNoteDraft] = useState(analysis?.userNotes || '');
  const [savingNote, setSavingNote] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setNoteDraft(analysis?.userNotes || '');
  }, [analysis?.id, analysis?.userNotes]);

  if (!analysis) return null;

  const {
    title,
    domainLabel,
    researchMode,
    criteria,
    alternatives,
    criterionWinners,
    recommendation,
    pipelineTrace,
    followUpQuestions = [],
    clarificationAnswers = {},
  } = analysis;

  const activeAnswers = Object.entries(clarificationAnswers || {}).filter(([, v]) => Boolean(v));

  const winner = alternatives[0];

  // Collect union of all spec keys across alternatives for the comparison table
  const allSpecKeys = [];
  const seenSpecs = new Set();
  for (const alt of alternatives) {
    for (const k of Object.keys(alt.specs || {})) {
      if (!seenSpecs.has(k)) {
        seenSpecs.add(k);
        allSpecKeys.push(k);
      }
    }
  }

  const handleWeightSlider = (criterionKey, nextVal) => {
    const nextWeights = {};
    for (const c of criteria) {
      nextWeights[c.key] = c.key === criterionKey ? Number(nextVal) : c.weight;
    }
    onReweight(nextWeights);
  };

  const handleResetEqualWeights = () => {
    const equalWeights = {};
    for (const c of criteria) {
      equalWeights[c.key] = 5;
    }
    onReweight(equalWeights);
  };

  const applyStrategyPreset = (strategy) => {
    const next = {};
    for (const c of criteria) {
      const k = c.key.toLowerCase();
      if (strategy === 'cost') {
        next[c.key] = /value|cost|financial|price/.test(k) ? 10 : 4;
      } else if (strategy === 'performance') {
        next[c.key] = /performance|capability|quality|growth|sound|camera/.test(k) ? 10 : 4;
      } else if (strategy === 'safety') {
        next[c.key] = /risk|safety|reliability|security|ecosystem|alignment/.test(k) ? 10 : 4;
      } else {
        next[c.key] = 5;
      }
    }
    onReweight(next);
  };

  const handleToggleStar = async () => {
    if (!analysis?.id) return;
    try {
      const updated = await api.updateHistoryMeta(analysis.id, { starred: !analysis.starred });
      onMetaUpdated?.(updated);
    } catch {}
  };

  const handleSaveNote = async () => {
    if (!analysis?.id) return;
    setSavingNote(true);
    try {
      const updated = await api.updateHistoryMeta(analysis.id, { userNotes: noteDraft });
      onMetaUpdated?.(updated);
    } finally {
      setSavingNote(false);
    }
  };

  const handleExportJSON = () => {
    const blob = new Blob([JSON.stringify(analysis, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nexora-decision-${analysis.id || 'export'}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopyMarkdown = async () => {
    const lines = [
      `# ${title}`,
      `**Domain:** ${domainLabel}`,
      `**Recommended Option:** ${recommendation.recommendedOption} (${recommendation.recommendedScore}/100, Confidence: ${recommendation.confidencePercent}%)`,
      '',
      `> ${recommendation.rationale}`,
      '',
      '## Ranking Summary',
      ...alternatives.map(
        (a) => `- **#${a.rank} ${a.name}** — ${a.weightedScore}/100 (${a.priceEstimate || 'N/A'}, Rating: ${a.userRating || 'N/A'})`
      ),
      '',
      '## Criteria Weights',
      ...criteria.map((c) => `- ${c.label}: ${c.weight}/10 (${c.weightPercent}%)`),
    ];
    await navigator.clipboard.writeText(lines.join('\n'));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500">
            <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 font-semibold text-indigo-700">
              {domainLabel}
            </span>
            <span>•</span>
            <span>Research: {researchMode === 'hybrid_kb_and_web' ? 'Curated Spec DB + Live Knowledge' : researchMode}</span>
            {pipelineTrace?.durationMs !== undefined && (
              <>
                <span>•</span>
                <span>Analyzed in {pipelineTrace.durationMs} ms</span>
              </>
            )}
          </div>
          <h2 className="mt-1 text-xl font-bold text-slate-900">{title}</h2>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2">
          {analysis.id && (
            <button
              type="button"
              onClick={handleToggleStar}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer transition ${
                analysis.starred
                  ? 'border-amber-300 bg-amber-50 text-amber-800'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Bookmark className={`h-3.5 w-3.5 ${analysis.starred ? 'fill-amber-400 text-amber-500' : ''}`} />
              {analysis.starred ? 'Saved' : 'Bookmark'}
            </button>
          )}
          <button
            type="button"
            onClick={handleCopyMarkdown}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'Copied' : 'Copy Summary'}
          </button>
          <button
            type="button"
            onClick={handleExportJSON}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            Export JSON
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Printer className="h-3.5 w-3.5" />
            Print
          </button>
          <button
            type="button"
            onClick={onNewDecision}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
          >
            New Comparison
          </button>
        </div>
      </div>

      {/* Recommendation Hero Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-slate-950 via-indigo-950 to-fuchsia-950 p-6 text-white shadow-lg ring-1 ring-indigo-500/30">
        <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-cyan-400/15 blur-3xl" />
        <div className="pointer-events-none absolute -left-16 -bottom-16 h-56 w-56 rounded-full bg-fuchsia-500/20 blur-3xl" />
        <div className="relative flex flex-col lg:flex-row lg:items-start lg:justify-between gap-6">
          <div className="space-y-3 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-semibold text-emerald-300 ring-1 ring-emerald-400/30">
                <Trophy className="h-3.5 w-3.5" />
                AI Recommended Choice
              </span>
              <span className="rounded-full bg-white/10 px-2.5 py-1 text-xs font-medium text-indigo-200">
                {recommendation.closenessLabel}
              </span>
              <span className="rounded-full bg-white/10 px-2.5 py-1 text-xs font-medium text-sky-200">
                {recommendation.confidencePercent}% Confidence
              </span>
            </div>

            <div className="flex items-center gap-4">
              <ScoreRing score={recommendation.recommendedScore} />
              <div>
                <h3 className="text-2xl font-bold tracking-tight">
                  {recommendation.headline}
                </h3>
                <p className="mt-1 text-sm leading-relaxed text-slate-200">
                  {recommendation.rationale}
                </p>
              </div>
            </div>

            {recommendation.runnerUpNote && (
              <div className="rounded-xl bg-white/10 px-4 py-2.5 text-xs text-indigo-100 border border-white/10">
                <strong className="text-white">Runner-up Trade-off:</strong> {recommendation.runnerUpNote}
              </div>
            )}
          </div>

          {/* Score Ranking Mini Leaderboard */}
          <div className="w-full lg:w-80 shrink-0 rounded-xl bg-white/10 p-4 backdrop-blur-xs border border-white/10 space-y-2.5">
            <div className="text-xs font-semibold uppercase tracking-wider text-indigo-200">
              Ranked Alternatives
            </div>
            {alternatives.map((alt) => (
              <div
                key={alt.name}
                className={`flex items-center justify-between rounded-lg px-3 py-2 ${
                  alt.rank === 1
                    ? 'bg-emerald-500/20 ring-1 ring-emerald-400/40'
                    : 'bg-white/5'
                }`}
              >
                <div className="min-w-0 pr-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-indigo-200">#{alt.rank}</span>
                    <span className="truncate text-sm font-semibold text-white">{alt.name}</span>
                  </div>
                  <div className="truncate text-[11px] text-slate-300">
                    {alt.bestFor}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-base font-bold text-white">{alt.weightedScore}</div>
                  <div className="text-[10px] text-slate-300">/ 100</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Personalized User Profile Summary + Inline Follow-Up Editor */}
      {followUpQuestions.length > 0 && (
        <div className="no-print rounded-2xl border border-indigo-200 bg-indigo-50/50 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-700">
              <UserCheck className="h-4 w-4 text-indigo-600" />
              <span className="font-bold text-slate-900">Your Profile Context:</span>
              {activeAnswers.length > 0 ? (
                activeAnswers.map(([k, v]) => (
                  <span
                    key={k}
                    className="rounded-full bg-white border border-indigo-200 px-2.5 py-0.5 text-[11px] font-medium text-indigo-800"
                  >
                    {v}
                  </span>
                ))
              ) : (
                <span className="text-slate-500">
                  No personal answers set yet — answer quick questions to tailor the winner to your background.
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                setProfileDraft({ ...(clarificationAnswers || {}) });
                setShowPersonalize((v) => !v);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer"
            >
              <HelpCircle className="h-3.5 w-3.5" />
              {showPersonalize ? 'Hide Questions' : 'Personalize / Change Background'}
            </button>
          </div>

          {showPersonalize && (
            <div className="rounded-xl border border-indigo-200 bg-white p-4 space-y-4">
              {followUpQuestions.map((q, idx) => (
                <div key={q.id} className="space-y-2">
                  <div className="text-xs font-bold text-slate-800">
                    {idx + 1}. {q.question}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {q.options.map((opt) => {
                      const selected = profileDraft[q.id] === opt;
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() =>
                            setProfileDraft((prev) => ({
                              ...prev,
                              [q.id]: prev[q.id] === opt ? '' : opt,
                            }))
                          }
                          className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition cursor-pointer ${
                            selected
                              ? 'border-indigo-600 bg-indigo-600 text-white'
                              : 'border-slate-300 bg-slate-50 text-slate-700 hover:border-indigo-300'
                          }`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                  <input
                    type="text"
                    value={profileDraft[q.id] || ''}
                    onChange={(e) =>
                      setProfileDraft((prev) => ({ ...prev, [q.id]: e.target.value }))
                    }
                    placeholder="Or type custom background/goal..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                  />
                </div>
              ))}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  disabled={isReweighting}
                  onClick={() => {
                    onUpdateProfile?.(profileDraft);
                    setShowPersonalize(false);
                  }}
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer"
                >
                  Apply & Re-Personalize Decision
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Why Each Option Could Be Best — Personalized Option-by-Option Decision Guide */}
      {recommendation.optionExplanations?.length > 0 && (
        <div className="space-y-3">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Why Each Option Could Be Best (Personalized Decision Guide)
            </h3>
            <p className="text-xs text-slate-500">
              Clear explanation of why each alternative wins in specific situations — and how strongly it fits your profile.
            </p>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {recommendation.optionExplanations.map((exp) => (
              <div
                key={exp.name}
                className={`rounded-2xl border p-5 shadow-xs space-y-3 ${
                  exp.isRecommended
                    ? 'border-emerald-300 bg-emerald-50/40 ring-1 ring-emerald-200'
                    : 'border-slate-200 bg-white'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`inline-flex h-6 items-center rounded-full px-2.5 text-xs font-bold ${
                          exp.isRecommended
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-800 text-white'
                        }`}
                      >
                        #{exp.rank} {exp.isRecommended ? 'Best For You' : 'Alternative'}
                      </span>
                      <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-bold text-indigo-700">
                        Profile Fit: {exp.profileFitPercent}%
                      </span>
                    </div>
                    <h4 className="mt-2 text-base font-bold text-slate-900">
                      Why {exp.name} is Best
                    </h4>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-lg font-extrabold text-slate-900">{exp.weightedScore}</div>
                    <div className="text-[10px] text-slate-500">/ 100</div>
                  </div>
                </div>

                <p className="text-xs leading-relaxed text-slate-700">{exp.whyBest}</p>

                <div className="rounded-xl border border-slate-200/80 bg-white/80 p-3 text-xs text-slate-700">
                  <strong className="text-slate-900">Your Profile Verdict:</strong>{' '}
                  {exp.whyChooseOverOthers}
                </div>

                {exp.fitReasons?.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {exp.fitReasons.map((reason, idx) => (
                      <span
                        key={idx}
                        className="inline-flex items-center gap-1 rounded-md bg-emerald-100/80 px-2 py-0.5 text-[11px] font-medium text-emerald-900"
                      >
                        <CheckCircle2 className="h-3 w-3 shrink-0 text-emerald-700" />
                        {reason}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Interactive Live What-If Weight Tuner + Visual Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Live Weight Sliders */}
        <div className="lg:col-span-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <Sliders className="h-4 w-4 text-indigo-600" />
              <h3 className="text-sm font-bold text-slate-900">
                What-If Weight Tuner
              </h3>
            </div>
            <button
              type="button"
              onClick={handleResetEqualWeights}
              disabled={isReweighting}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-indigo-600"
            >
              <RotateCcw className="h-3 w-3" />
              Equalize
            </button>
          </div>
          <p className="text-xs text-slate-500">
            Adjust sliders or test a 1-click decision strategy to watch rankings & charts react live.
          </p>

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => applyStrategyPreset('balanced')}
              className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-indigo-50 hover:text-indigo-700 cursor-pointer"
            >
              Balanced
            </button>
            <button
              type="button"
              onClick={() => applyStrategyPreset('cost')}
              className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-indigo-50 hover:text-indigo-700 cursor-pointer"
            >
              Budget / ROI
            </button>
            <button
              type="button"
              onClick={() => applyStrategyPreset('performance')}
              className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-indigo-50 hover:text-indigo-700 cursor-pointer"
            >
              Peak Quality
            </button>
            <button
              type="button"
              onClick={() => applyStrategyPreset('safety')}
              className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-indigo-50 hover:text-indigo-700 cursor-pointer"
            >
              Low-Risk
            </button>
          </div>

          <div className="space-y-3.5">
            {criteria.map((c) => (
              <div key={c.key} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-700">{c.label}</span>
                  <span className="font-bold text-indigo-700">
                    {c.weight}/10 <span className="font-normal text-slate-400">({c.weightPercent}%)</span>
                  </span>
                </div>
                <input
                  type="range"
                  min="1"
                  max="10"
                  step="0.5"
                  value={c.weight}
                  onChange={(e) => handleWeightSlider(c.key, e.target.value)}
                  className="w-full accent-indigo-600 cursor-pointer"
                />
              </div>
            ))}
          </div>
        </div>

        {/* Radar & Weighted Contribution Charts */}
        <div className="lg:col-span-8 grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <h3 className="text-sm font-bold text-slate-900 mb-1">
              Multi-Criteria Radar Profile
            </h3>
            <p className="text-xs text-slate-500 mb-3">
              Hover any alternative pill to isolate its polygon across all criteria.
            </p>
            <RadarComparisonChart criteria={criteria} alternatives={alternatives} />
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs flex flex-col justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900 mb-1">
                Weighted Score Breakdown
              </h3>
              <p className="text-xs text-slate-500 mb-4">
                Exact point contribution of each criterion toward the 100-point total.
              </p>
              <WeightedContributionChart criteria={criteria} alternatives={alternatives} />
            </div>
          </div>

          <div className="md:col-span-2 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <h3 className="text-sm font-bold text-slate-900 mb-1">
              Criterion-by-Criterion Score Comparison (0–100)
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              Side-by-side raw evaluation score for every alternative on each dimension.
            </p>
            <CriterionBarChart criteria={criteria} alternatives={alternatives} />
          </div>
        </div>
      </div>

      {/* Comprehensive Comparison Matrix Table */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        <div className="border-b border-slate-100 px-6 py-4">
          <h3 className="text-base font-bold text-slate-900">
            Comprehensive Specification & Score Comparison Matrix
          </h3>
          <p className="text-xs text-slate-500">
            Automatically researched attributes, pricing, ratings, and criterion scores.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-600">
              <tr>
                <th className="px-5 py-3.5 min-w-[180px]">Attribute / Criterion</th>
                {alternatives.map((alt) => (
                  <th key={alt.name} className="px-5 py-3.5 min-w-[200px]">
                    <div className="flex items-center gap-1.5">
                      <span>{alt.name}</span>
                      {alt.rank === 1 && (
                        <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700">
                          #1
                        </span>
                      )}
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              <tr className="bg-indigo-50/40 font-semibold">
                <td className="px-5 py-3 text-slate-800">Overall Weighted Score</td>
                {alternatives.map((alt) => (
                  <td key={alt.name} className="px-5 py-3 text-indigo-700 font-bold">
                    {alt.weightedScore} / 100
                  </td>
                ))}
              </tr>
              <tr>
                <td className="px-5 py-3 font-medium text-slate-600">Estimated Price</td>
                {alternatives.map((alt) => (
                  <td key={alt.name} className="px-5 py-3 text-slate-900 font-medium">
                    {alt.priceEstimate || 'N/A'}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="px-5 py-3 font-medium text-slate-600">User Rating</td>
                {alternatives.map((alt) => (
                  <td key={alt.name} className="px-5 py-3">
                    <div className="inline-flex items-center gap-1 text-slate-900 font-medium">
                      <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                      <span>{alt.userRating || 'N/A'}</span>
                      {alt.reviewCount && (
                        <span className="text-xs text-slate-400">({alt.reviewCount})</span>
                      )}
                    </div>
                  </td>
                ))}
              </tr>
              <tr>
                <td className="px-5 py-3 font-medium text-slate-600">Research Source</td>
                {alternatives.map((alt) => (
                  <td key={alt.name} className="px-5 py-3 text-xs text-slate-600">
                    {alt.dataSource}
                  </td>
                ))}
              </tr>

              {/* Dynamic Specs Rows */}
              {allSpecKeys.map((specKey) => (
                <tr key={specKey}>
                  <td className="px-5 py-3 font-medium text-slate-600">{specKey}</td>
                  {alternatives.map((alt) => (
                    <td key={alt.name} className="px-5 py-3 text-xs text-slate-700 leading-relaxed">
                      {alt.specs?.[specKey] || '—'}
                    </td>
                  ))}
                </tr>
              ))}

              {/* Criterion Score Rows */}
              {criteria.map((c) => {
                const leaders = criterionWinners?.[c.key]?.leaders || [];
                return (
                  <tr key={c.key} className="bg-slate-50/40">
                    <td className="px-5 py-3 font-medium text-slate-700">
                      {c.label}{' '}
                      <span className="text-xs text-slate-400">({c.weightPercent}%)</span>
                    </td>
                    {alternatives.map((alt) => {
                      const val = alt.breakdown?.[c.key]?.rawScore ?? alt.scores?.[c.key] ?? 0;
                      const isWinner = leaders.includes(alt.name);
                      return (
                        <td key={alt.name} className="px-5 py-3">
                          <span
                            className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-bold ${
                              isWinner
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {val}/100
                            {isWinner && <Trophy className="h-3 w-3 text-emerald-600" />}
                          </span>
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Detailed Pros, Cons, Risks & Benefits per Alternative */}
      <div className="space-y-4">
        <h3 className="text-base font-bold text-slate-900">
          AI Analysis Engine: Advantages, Disadvantages, Risks & Benefits
        </h3>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {alternatives.map((alt) => (
            <div
              key={alt.name}
              className={`rounded-2xl border bg-white p-6 shadow-xs space-y-4 ${
                alt.rank === 1 ? 'border-emerald-300 ring-1 ring-emerald-200' : 'border-slate-200'
              }`}
            >
              <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-slate-900 text-xs font-bold text-white">
                      #{alt.rank}
                    </span>
                    <h4 className="text-base font-bold text-slate-900">{alt.name}</h4>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">{alt.summary}</p>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-lg font-extrabold text-indigo-700">{alt.weightedScore}</div>
                  <div className="text-[11px] font-medium text-slate-500">
                    Risk: {alt.analysis?.riskLevel || 'Low'}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {/* Pros */}
                <div className="space-y-1.5">
                  <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-700">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Advantages (Pros)
                  </div>
                  <ul className="space-y-1 text-xs text-slate-700">
                    {(alt.analysis?.pros || []).map((item, i) => (
                      <li key={i} className="flex items-start gap-1.5">
                        <span className="mt-1 h-1.5 w-1.5 rounded-full bg-emerald-500 shrink-0" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Cons */}
                <div className="space-y-1.5">
                  <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-rose-700">
                    <XCircle className="h-3.5 w-3.5" />
                    Disadvantages (Cons)
                  </div>
                  <ul className="space-y-1 text-xs text-slate-700">
                    {(alt.analysis?.cons || []).map((item, i) => (
                      <li key={i} className="flex items-start gap-1.5">
                        <span className="mt-1 h-1.5 w-1.5 rounded-full bg-rose-500 shrink-0" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Risks */}
                <div className="space-y-1.5">
                  <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-700">
                    <ShieldAlert className="h-3.5 w-3.5" />
                    Potential Risks
                  </div>
                  <ul className="space-y-1 text-xs text-slate-700">
                    {(alt.analysis?.risks || []).map((item, i) => (
                      <li key={i} className="flex items-start gap-1.5">
                        <span className="mt-1 h-1.5 w-1.5 rounded-full bg-amber-500 shrink-0" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Benefits */}
                <div className="space-y-1.5">
                  <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-indigo-700">
                    <Sparkles className="h-3.5 w-3.5" />
                    Key Benefits
                  </div>
                  <ul className="space-y-1 text-xs text-slate-700">
                    {(alt.analysis?.benefits || []).map((item, i) => (
                      <li key={i} className="flex items-start gap-1.5">
                        <span className="mt-1 h-1.5 w-1.5 rounded-full bg-indigo-500 shrink-0" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {alt.wikiReference?.url && (
                <div className="pt-2 border-t border-slate-100 text-[11px] text-slate-500">
                  Live Knowledge Reference:{' '}
                  <a
                    href={alt.wikiReference.url}
                    target="_blank"
                    rel="noreferrer"
                    className="font-medium text-indigo-600 hover:underline"
                  >
                    {alt.wikiReference.title} (Wikipedia)
                  </a>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Personal Decision Notes (persisted to SQLite) */}
      {analysis.id && (
        <div className="no-print rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <StickyNote className="h-4 w-4 text-indigo-600" />
              <h3 className="text-sm font-bold text-slate-900">Personal Decision Notes</h3>
            </div>
            <button
              type="button"
              disabled={savingNote}
              onClick={handleSaveNote}
              className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
            >
              {savingNote ? 'Saving...' : 'Save Note'}
            </button>
          </div>
          <textarea
            rows={2}
            value={noteDraft}
            onChange={(e) => setNoteDraft(e.target.value)}
            placeholder="Write your own takeaways, shortlisted dates, or final decision notes here..."
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none"
          />
        </div>
      )}

      {/* Collapsible NLP & Pipeline Traceability Inspector */}
      <div className="no-print rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        <button
          type="button"
          onClick={() => setShowTrace((v) => !v)}
          className="flex w-full items-center justify-between px-6 py-4 text-left hover:bg-slate-50"
        >
          <div className="flex items-center gap-2">
            <Cpu className="h-4 w-4 text-indigo-600" />
            <span className="text-sm font-bold text-slate-900">
              NLP & Pipeline Execution Trace (Input Processing → NLP → Analysis → Weighted Scoring)
            </span>
          </div>
          {showTrace ? <ChevronUp className="h-4 w-4 text-slate-500" /> : <ChevronDown className="h-4 w-4 text-slate-500" />}
        </button>

        {showTrace && pipelineTrace && (
          <div className="border-t border-slate-100 bg-slate-50/70 p-6 grid grid-cols-1 gap-4 md:grid-cols-2 text-xs">
            <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
              <h4 className="font-bold text-slate-800">Stage 2: Input Processing</h4>
              <div>
                <span className="text-slate-500">Extracted Budget:</span>{' '}
                <strong>{pipelineTrace.inputProcessing?.extractedBudget?.raw || 'None detected'}</strong>
              </div>
              <div>
                <span className="text-slate-500">Meaningful Tokens ({pipelineTrace.inputProcessing?.totalTokens} total):</span>
                <div className="mt-1 flex flex-wrap gap-1">
                  {(pipelineTrace.inputProcessing?.meaningfulTokens || []).map((tok, i) => (
                    <span key={i} className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-700">
                      {tok}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
              <h4 className="font-bold text-slate-800">Stage 3: NLP Intent & Criteria Extraction</h4>
              <div>
                <span className="text-slate-500">Detected Domain:</span>{' '}
                <strong>{pipelineTrace.nlpProcessing?.intent?.domainLabel}</strong>{' '}
                ({Math.round((pipelineTrace.nlpProcessing?.intent?.domainConfidence || 0.7) * 100)}%)
              </div>
              <div>
                <span className="text-slate-500">Decision Intent:</span>{' '}
                <strong>{pipelineTrace.nlpProcessing?.intent?.intentLabel}</strong>
              </div>
              {pipelineTrace.nlpProcessing?.nlpAdjustments?.length > 0 && (
                <div>
                  <span className="text-slate-500">NLP Weight Adjustments:</span>
                  <ul className="mt-1 space-y-1 text-slate-700">
                    {pipelineTrace.nlpProcessing.nlpAdjustments.map((adj, i) => (
                      <li key={i}>
                        • <strong>{adj.criterion}</strong>: {adj.baseWeight} → {adj.adjustedWeight} ({adj.reason})
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

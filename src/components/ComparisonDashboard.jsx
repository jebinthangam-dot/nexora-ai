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
  BookOpen,
  ExternalLink,
  AlertTriangle,
  Compass,
  Wallet,
  Zap,
  Target,
} from 'lucide-react';
import {
  RadarComparisonChart,
  WeightedContributionChart,
  CriterionBarChart,
  ScoreRing,
} from './Charts.jsx';
import { api } from '../api.js';
import { SmartInput, SmartTextarea } from './SmartInputs.jsx';

function EvidenceBadge({ status }) {
  if (status === 'verified_kb') {
    return (
      <span className="rounded-full border border-emerald-500/35 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
        Verified Reference DB
      </span>
    );
  }
  if (status === 'live_evidence' || status === 'llm_synthesized') {
    return (
      <span className="rounded-full border border-cyan-500/35 bg-cyan-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-cyan-300">
        {status === 'llm_synthesized' ? 'Server LLM + Evidence' : 'Retrieved Live Evidence'}
      </span>
    );
  }
  return (
    <span className="rounded-full border border-amber-500/35 bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-300">
      Heuristic Estimate (Unverified)
    </span>
  );
}

export function ComparisonDashboard({
  analysis,
  onReweight,
  onUpdateProfile,
  onMetaUpdated,
  isReweighting,
  onNewDecision,
  onCompareSuggestion,
}) {
  const [showTrace, setShowTrace] = useState(false);
  const [showPersonalize, setShowPersonalize] = useState(false);
  const [activeTab, setActiveTab] = useState('all'); // 'all' | 'personalize' | 'guidance' | 'evidence'
  const [matrixFilter, setMatrixFilter] = useState('all'); // 'all' | 'diffs' | 'criteria' | 'specs'
  const [profileDraft, setProfileDraft] = useState({});
  const [noteDraft, setNoteDraft] = useState(analysis?.userNotes || '');
  const [savingNote, setSavingNote] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setNoteDraft(analysis?.userNotes || '');
    setProfileDraft({ ...(analysis?.clarificationAnswers || {}) });
  }, [analysis?.id, analysis?.userNotes, analysis?.clarificationAnswers]);

  if (!analysis) return null;

  const {
    title,
    domainLabel,
    researchMode,
    criteria = [],
    alternatives = [],
    criterionWinners = {},
    recommendation = {},
    pipelineTrace,
    followUpQuestions = [],
    detectedContext = [],
    clarificationAnswers = {},
    statedAssumptions = [],
    evidenceMetrics = {},
    criteriaAudit = {},
    constraintSummary = {},
    intentAnalysis = {},
    learnedInsights = null,
  } = analysis;

  const criterionLabelMap = Object.fromEntries(criteria.map((c) => [c.key, c.label]));
  const isPersonalizeOpen = activeTab === 'personalize' || showPersonalize;
  const showPersonalizeSection = activeTab === 'all' || activeTab === 'personalize';
  const showGuidanceSection = activeTab === 'all' || activeTab === 'guidance';
  const showEvidenceSection = activeTab === 'all' || activeTab === 'evidence';

  const activeAnswers = Object.entries(clarificationAnswers || {}).filter(([, v]) => Boolean(v));
  const awards = recommendation.awards || {};
  const evidenceSummary = recommendation.evidenceSummary || {};
  const totalWeightPercent =
    Math.round(criteria.reduce((sum, c) => sum + (Number(c.weightPercent) || 0), 0) * 10) / 10;

  const ignoredMetaSpecs = new Set(['Category', 'Evidence Mode']);
  const allSpecKeys = [];
  const seenSpecs = new Set();
  for (const alt of alternatives) {
    for (const k of Object.keys(alt.specs || {})) {
      if (ignoredMetaSpecs.has(k)) continue;
      if (!seenSpecs.has(k)) {
        seenSpecs.add(k);
        allSpecKeys.push(k);
      }
    }
  }

  const domainLower = String(analysis.domain || domainLabel || '').toLowerCase();
  const domainCostLabel = /education|degree|course/.test(domainLower)
    ? 'Course Fees / Cost Estimate'
    : /real estate|housing|cities/.test(String(domainLabel || '').toLowerCase())
    ? 'Monthly Rent / Ownership Cost'
    : /career|job/.test(domainLower)
    ? 'Compensation / Financial Impact'
    : /insurance/.test(domainLower)
    ? 'Annual Premium Estimate'
    : /finance|invest/.test(domainLower)
    ? 'Fees / Capital Estimate'
    : domainLower === 'general'
    ? 'Cost / Resource Estimate'
    : 'Price / Cost Estimate';

  const hasAnyRating = alternatives.some((alt) => Boolean(alt.userRating));
  const hasDistinctPrices =
    new Set(alternatives.map((a) => String(a.priceEstimate || '').trim()).filter(Boolean)).size > 1;

  const specDiffMap = Object.fromEntries(
    allSpecKeys.map((k) => {
      const vals = alternatives.map((a) => String(a.specs?.[k] || '—').trim().toLowerCase());
      return [k, new Set(vals).size > 1];
    })
  );

  const criterionSpreadMap = {};
  let maxCriterionSpread = 0;
  let biggestSeparatorKey = null;
  for (const c of criteria) {
    const vals = alternatives
      .map((a) => {
        const b = a.breakdown?.[c.key];
        if (b?.applicabilityState === 'NOT_APPLICABLE') return null;
        const v = b ? b.rawScore : a.scores?.[c.key];
        return typeof v === 'number' ? v : null;
      })
      .filter((v) => v !== null);
    const spread = vals.length >= 2 ? Math.max(...vals) - Math.min(...vals) : 0;
    const maxVal = vals.length > 0 ? Math.max(...vals) : null;
    criterionSpreadMap[c.key] = { spread, maxVal };
    if (spread > maxCriterionSpread) {
      maxCriterionSpread = spread;
      biggestSeparatorKey = c.key;
    }
  }

  const visibleSpecKeys =
    matrixFilter === 'criteria'
      ? []
      : matrixFilter === 'diffs'
      ? allSpecKeys.filter((k) => specDiffMap[k])
      : allSpecKeys;

  const visibleCriteria =
    matrixFilter === 'specs'
      ? []
      : matrixFilter === 'diffs'
      ? criteria.filter((c) => (criterionSpreadMap[c.key]?.spread ?? 0) >= 5)
      : criteria;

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
        next[c.key] = /value|cost|financial|price|fees|mileage|efficiency/.test(k) ? 10 : 4;
      } else if (strategy === 'performance') {
        next[c.key] = /performance|capability|quality|growth|sound|camera|gpu|efficacy|placements/.test(k) ? 10 : 4;
      } else if (strategy === 'safety') {
        next[c.key] = /risk|safety|reliability|security|ecosystem|alignment|evidence|software_updates/.test(k) ? 10 : 4;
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
    } catch {
    } finally {
      setSavingNote(false);
    }
  };

  const handleExportJSON = () => {
    const blob = new Blob([JSON.stringify(analysis, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(title || 'nexora-decision').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopyMarkdown = async () => {
    const lines = [
      `# ${title}`,
      `**Category:** ${domainLabel}`,
      `**Recommended Option:** ${recommendation.recommendedOption} (${recommendation.recommendedScore}/100, Confidence: ${recommendation.confidencePercent}%)`,
      '',
      `> ${recommendation.rationale}`,
      '',
      '## Ranking Summary',
      ...alternatives.map(
        (a) => `- **#${a.rank} ${a.name}** — ${a.weightedScore}/100 (${a.priceEstimate || 'Unavailable'}, Rating: ${a.userRating || 'Unavailable'})`
      ),
      '',
      '## Criteria Weights (100%)',
      ...criteria.map((c) => `- ${c.label}: ${c.weight}/10 (${c.weightPercent}%) — ${c.weightReason || c.whyItMatters}`),
    ];
    await navigator.clipboard.writeText(lines.join('\n'));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-6">
      {/* Top Report Header & Action Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-400">
            <span className="rounded-full border border-indigo-500/35 bg-indigo-500/15 px-2.5 py-0.5 font-semibold text-indigo-300">
              {domainLabel}
            </span>
            <span>•</span>
            <span>Mode: {researchMode}</span>
            {pipelineTrace?.durationMs !== undefined && (
              <>
                <span>•</span>
                <span>Analyzed in {pipelineTrace.durationMs} ms</span>
              </>
            )}
          </div>
          <h2 className="mt-1.5 text-lg sm:text-xl font-bold text-slate-100 break-words">
            {title}
          </h2>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2">
          {analysis.id && (
            <button
              type="button"
              onClick={handleToggleStar}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold cursor-pointer transition ${
                analysis.starred
                  ? 'border-amber-400/50 bg-amber-500/15 text-amber-300'
                  : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
              }`}
            >
              <Bookmark className={`h-3.5 w-3.5 ${analysis.starred ? 'fill-amber-400 text-amber-400' : ''}`} />
              {analysis.starred ? 'Saved' : 'Bookmark'}
            </button>
          )}
          <button
            type="button"
            onClick={handleCopyMarkdown}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:bg-slate-800 cursor-pointer"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'Copied' : 'Copy Report'}
          </button>
          <button
            type="button"
            onClick={handleExportJSON}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:bg-slate-800 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            Export JSON
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:bg-slate-800 cursor-pointer"
          >
            <Printer className="h-3.5 w-3.5" />
            Print
          </button>
          <button
            type="button"
            onClick={onNewDecision}
            className="nexora-btn-primary inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold cursor-pointer"
          >
            New Comparison
          </button>
        </div>
      </div>

      {/* Final Decision Report Hero Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#061316] via-[#0a2321] to-[#0f171f] p-5 sm:p-6 text-white shadow-xl ring-1 ring-emerald-500/35">
        <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-amber-400/15 blur-3xl" />
        <div className="pointer-events-none absolute -left-16 -bottom-16 h-56 w-56 rounded-full bg-emerald-500/20 blur-3xl" />
        <div className="relative flex flex-col lg:flex-row lg:items-start lg:justify-between gap-6">
          <div className="space-y-3 flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-semibold text-emerald-300 ring-1 ring-emerald-400/30">
                <Trophy className="h-3.5 w-3.5" />
                Final Personalized Recommendation
              </span>
              <span className="rounded-full bg-white/10 px-2.5 py-1 text-xs font-medium text-amber-200">
                {recommendation.closenessLabel}
              </span>
              <span className="rounded-full bg-white/10 px-2.5 py-1 text-xs font-medium text-cyan-200">
                {evidenceMetrics?.evidenceCoveragePercent ?? recommendation.evidenceCoveragePercent ?? 0}% Evidence Coverage
              </span>
              <span className="rounded-full bg-white/10 px-2.5 py-1 text-xs font-medium text-emerald-200">
                {evidenceMetrics?.evidenceConfidencePercent ?? recommendation.confidencePercent}% Evidence Confidence
              </span>
            </div>

            {recommendation.uncertaintyNotice && (
              <div className="flex items-start gap-2 rounded-xl border border-amber-400/35 bg-amber-500/15 px-3.5 py-2 text-xs text-amber-100">
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-300 mt-0.5" />
                <span>{recommendation.uncertaintyNotice}</span>
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center gap-4">
              <ScoreRing score={recommendation.recommendedScore} />
              <div className="min-w-0">
                <h3 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
                  {recommendation.headline}
                </h3>
                <p className="mt-1.5 text-xs sm:text-sm leading-relaxed text-slate-200">
                  {recommendation.rationale}
                </p>
              </div>
            </div>

            {recommendation.runnerUpNote && (
              <div className="rounded-xl bg-white/10 px-4 py-2.5 text-xs text-indigo-100 border border-white/10 leading-relaxed">
                <strong className="text-white">Runner-up Trade-off:</strong> {recommendation.runnerUpNote}
              </div>
            )}
          </div>

          <div className="w-full lg:w-80 shrink-0 rounded-xl bg-slate-950/60 p-4 backdrop-blur-sm border border-white/10 space-y-2.5">
            <div className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
              Overall Ranked Scores
            </div>
            {alternatives.map((alt) => (
              <div
                key={alt.name}
                className={`flex items-center justify-between gap-2 rounded-lg px-3 py-2 ${
                  alt.rank === 1
                    ? 'bg-emerald-500/20 ring-1 ring-emerald-400/40'
                    : 'bg-white/5'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-cyan-300">#{alt.rank}</span>
                    <span className="truncate text-sm font-semibold text-white">{alt.name}</span>
                  </div>
                  <div className="truncate text-[11px] text-slate-300">
                    {alt.bestFor}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-base font-bold text-white">{alt.weightedScore}</div>
                  <div className="text-[10px] text-slate-400">/ 100</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Step 13 Situational Award Cards (Overall / Budget / Performance / User Priorities) */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {awards.bestOverall && (
          <div className="nexora-panel rounded-xl p-4 space-y-1.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-300">
              <Trophy className="h-4 w-4" />
              <span>Best Overall Option</span>
            </div>
            <div className="text-sm font-bold text-slate-100 truncate">{awards.bestOverall.name}</div>
            <p className="text-xs text-slate-400 leading-relaxed">{awards.bestOverall.reason}</p>
          </div>
        )}
        {awards.bestBudget && (
          <div className="nexora-panel rounded-xl p-4 space-y-1.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-cyan-300">
              <Wallet className="h-4 w-4" />
              <span>Best Budget / Value Option</span>
            </div>
            <div className="text-sm font-bold text-slate-100 truncate">{awards.bestBudget.name}</div>
            <p className="text-xs text-slate-400">
              Value score {awards.bestBudget.score}/100 · {awards.bestBudget.detail}
            </p>
          </div>
        )}
        {awards.bestPerformance && (
          <div className="nexora-panel rounded-xl p-4 space-y-1.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-amber-300">
              <Zap className="h-4 w-4" />
              <span>Best Performance Option</span>
            </div>
            <div className="text-sm font-bold text-slate-100 truncate">{awards.bestPerformance.name}</div>
            <p className="text-xs text-slate-400">
              Capability score {awards.bestPerformance.score}/100 · {awards.bestPerformance.detail}
            </p>
          </div>
        )}
        {awards.bestForUserPriorities && (
          <div className="nexora-panel rounded-xl p-4 space-y-1.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-teal-300">
              <Target className="h-4 w-4" />
              <span>Best for Your Priorities</span>
            </div>
            <div className="text-sm font-bold text-slate-100 truncate">{awards.bestForUserPriorities.name}</div>
            <p className="text-xs text-slate-400 leading-relaxed">{awards.bestForUserPriorities.reason}</p>
          </div>
        )}
      </div>

      {/* Stated Assumptions & Missing Preference Notice */}
      {statedAssumptions.length > 0 && (
        <div className="rounded-xl border border-amber-500/25 bg-amber-500/10 p-4 space-y-1.5 text-xs text-amber-200">
          <div className="flex items-center gap-1.5 font-bold text-amber-300">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>Stated Assumptions (Adjust Weights or Profile Below to Customize)</span>
          </div>
          <ul className="space-y-1 pl-5 list-disc text-amber-100/90">
            {statedAssumptions.map((a, i) => (
              <li key={i}>{a}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Adaptive Learning & Suitable Next Comparisons */}
      {learnedInsights &&
        (learnedInsights.weightAdjustmentsApplied?.length > 0 ||
          learnedInsights.missingPeerAlternatives?.length > 0 ||
          learnedInsights.suitableNextComparisons?.length > 0) && (
          <div className="no-print nexora-panel rounded-2xl p-4 sm:p-5 space-y-3 border border-cyan-500/25">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-cyan-300">
                <Sparkles className="h-4 w-4 shrink-0" />
                <span>
                  {learnedInsights.historyCountInDomain > 0
                    ? `Learned From Your Past ${domainLabel} Comparisons (${learnedInsights.historyCountInDomain} prior)`
                    : `Suitable Alternatives & Follow-Up Comparisons (${domainLabel})`}
                </span>
              </div>
              {learnedInsights.typicalBudget && (
                <span className="rounded-full border border-slate-700 bg-slate-900 px-2.5 py-0.5 text-[11px] text-slate-300">
                  Typical budget: {learnedInsights.typicalBudget.formatted}
                </span>
              )}
            </div>

            {learnedInsights.weightAdjustmentsApplied?.length > 0 && (
              <div className="text-xs text-slate-300">
                <span className="font-semibold text-indigo-300">Auto-calibrated priorities from history: </span>
                {learnedInsights.weightAdjustmentsApplied.map((w) => `${w.label} (+${w.boost})`).join(', ')}
              </div>
            )}

            {learnedInsights.missingPeerAlternatives?.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="text-slate-400">Notable rivals not in this comparison:</span>
                {learnedInsights.missingPeerAlternatives.map((peer) => (
                  <span
                    key={peer.name}
                    title={peer.reason}
                    className="rounded-full border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] text-emerald-200"
                  >
                    {peer.name} {peer.priceEstimate ? `(${peer.priceEstimate})` : ''}
                  </span>
                ))}
              </div>
            )}

            {learnedInsights.suitableNextComparisons?.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {learnedInsights.suitableNextComparisons.slice(0, 3).map((item) => (
                  <div
                    key={item.title}
                    className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 flex flex-col justify-between gap-2"
                  >
                    <div>
                      <div className="text-xs font-semibold text-slate-100">{item.title}</div>
                      <p className="text-[11px] text-slate-400 mt-0.5 line-clamp-2">{item.reason}</p>
                    </div>
                    {typeof onCompareSuggestion === 'function' && (
                      <button
                        type="button"
                        onClick={() => onCompareSuggestion(item)}
                        className="self-start rounded-lg border border-cyan-500/40 bg-cyan-500/15 hover:bg-cyan-500/25 px-2.5 py-1 text-[11px] font-semibold text-cyan-200 cursor-pointer"
                      >
                        Run Suitable Comparison →
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

      {/* Report Navigation Tabs (All | Personalize | Report & Guidance | Metrics & Evidence) */}
      <div
        role="tablist"
        aria-label="Decision Report Sections"
        className="no-print flex flex-wrap items-center gap-2 rounded-2xl border border-slate-800 bg-slate-900/90 p-1.5"
      >
        {[
          { id: 'all', label: 'All Sections' },
          { id: 'personalize', label: 'Personalize & Weights' },
          { id: 'guidance', label: 'Guidance & Matrix' },
          { id: 'evidence', label: 'Metrics & Evidence' },
        ].map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-[38px] flex-1 sm:flex-none rounded-xl px-4 py-1.5 text-xs font-semibold transition cursor-pointer ${
                isActive
                  ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-xs'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Personalized User Profile Context + Content-Specific Personalize Editor */}
      {showPersonalizeSection && followUpQuestions.length > 0 && (
        <div className="no-print nexora-panel rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="space-y-1.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300">
                <UserCheck className="h-4 w-4 text-cyan-400 shrink-0" />
                <span className="font-bold text-slate-100">Personalize for Your Query ({domainLabel}):</span>
                {activeAnswers.length > 0 ? (
                  activeAnswers.map(([k, v]) => (
                    <span
                      key={k}
                      className="rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-medium text-emerald-200"
                    >
                      {v}
                    </span>
                  ))
                ) : (
                  <span className="text-slate-400">
                    Tailored follow-ups ready — answer below to tune weights &amp; option fit.
                  </span>
                )}
              </div>
              {detectedContext.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400">
                  <span>Query signals:</span>
                  {detectedContext.map((ctx) => (
                    <span key={ctx} className="rounded bg-slate-800/90 px-2 py-0.5 text-slate-300">
                      {ctx}
                    </span>
                  ))}
                </div>
              )}
            </div>
            {activeTab !== 'personalize' && (
              <button
                type="button"
                onClick={() => {
                  setProfileDraft({ ...(clarificationAnswers || {}) });
                  setShowPersonalize((v) => !v);
                }}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 cursor-pointer"
              >
                <HelpCircle className="h-3.5 w-3.5" />
                {showPersonalize ? 'Hide Questions' : 'Personalize / Update Profile'}
              </button>
            )}
          </div>

          {isPersonalizeOpen && (
            <div className="nexora-subpanel rounded-xl p-4 space-y-4">
              {followUpQuestions.map((q, idx) => (
                <div key={q.id} className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-bold text-slate-200">
                      {idx + 1}. {q.question}
                    </div>
                    {q.affectsCriteria?.length > 0 && (
                      <span className="rounded-full border border-slate-700 bg-slate-900 px-2 py-0.5 text-[10px] font-semibold text-cyan-300">
                        Tunes: {q.affectsCriteria.map((k) => criterionLabelMap[k] || k).join(', ')}
                      </span>
                    )}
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
                          className={`min-h-[34px] rounded-lg border px-3 py-1.5 text-xs font-medium text-left transition cursor-pointer ${
                            selected
                              ? 'border-emerald-400 bg-emerald-600 text-white'
                              : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-teal-500/50'
                          }`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                  <SmartInput
                    type="text"
                    value={profileDraft[q.id] || ''}
                    onChange={(e) =>
                      setProfileDraft((prev) => ({ ...prev, [q.id]: e.target.value }))
                    }
                    placeholder="Or type your custom situation..."
                    className="w-full min-h-[38px] rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                  />
                </div>
              ))}
              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={isReweighting}
                  onClick={() => {
                    onUpdateProfile?.(profileDraft);
                    setShowPersonalize(false);
                  }}
                  className="nexora-btn-primary min-h-[38px] rounded-xl px-4 py-2 text-xs font-semibold cursor-pointer"
                >
                  Apply &amp; Re-Personalize
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Interactive Live Weight Tuner + Criterion Explanations + Visual Charts */}
      {(showPersonalizeSection || showEvidenceSection) && (
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-5 nexora-panel rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div className="flex items-center gap-2">
              <Sliders className="h-4 w-4 text-cyan-400" />
              <h3 className="text-sm font-bold text-slate-100">
                Weight Distribution ({totalWeightPercent}%)
              </h3>
            </div>
            <button
              type="button"
              onClick={handleResetEqualWeights}
              disabled={isReweighting}
              className="inline-flex min-h-[32px] items-center gap-1 rounded-lg px-2 text-xs font-medium text-slate-400 hover:bg-slate-800 hover:text-cyan-300 cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" />
              Equalize
            </button>
          </div>
          <p className="text-xs text-slate-400">
            Modify any criterion weight below — percentages stay normalized to 100% and rankings recalculate live.
          </p>

          <div className="flex flex-wrap gap-1.5">
            {[
              ['balanced', 'Balanced'],
              ['cost', 'Budget / ROI'],
              ['performance', 'Peak Quality'],
              ['safety', 'Low-Risk'],
            ].map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => applyStrategyPreset(key)}
                className="min-h-[32px] rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-slate-300 hover:border-cyan-500/50 hover:text-cyan-300 cursor-pointer"
              >
                {label}
              </button>
            ))}
          </div>

          <div className="space-y-4">
            {criteria.map((c) => (
              <div key={c.key} className="nexora-subpanel rounded-xl p-3 space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-slate-100">{c.label}</span>
                  <span className="font-bold text-cyan-300 shrink-0">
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
                  className="w-full accent-cyan-400 cursor-pointer"
                />
                <div className="text-[11px] text-slate-400 leading-snug">
                  <strong className="text-slate-300">Why it matters:</strong> {c.whyItMatters || c.description}
                </div>
                {c.weightReason && (
                  <div className="text-[11px] text-indigo-300/90 leading-snug">
                    {c.weightReason}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Radar, Contribution, and Criterion Bar Charts */}
        <div className="lg:col-span-7 grid grid-cols-1 gap-6">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <div className="nexora-panel rounded-2xl p-5">
              <h3 className="text-sm font-bold text-slate-100 mb-1">
                Multi-Criteria Radar Profile
              </h3>
              <p className="text-xs text-slate-400 mb-3">
                Hover or tap any pill to isolate an option.
              </p>
              <RadarComparisonChart criteria={criteria} alternatives={alternatives} />
            </div>

            <div className="nexora-panel rounded-2xl p-5 flex flex-col justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-100 mb-1">
                  Weighted Score Breakdown
                </h3>
                <p className="text-xs text-slate-400 mb-4">
                  Point contribution of each criterion to the 100-pt score.
                </p>
                <WeightedContributionChart criteria={criteria} alternatives={alternatives} />
              </div>
            </div>
          </div>

          <div className="nexora-panel rounded-2xl p-5">
            <h3 className="text-sm font-bold text-slate-100 mb-1">
              Criterion-by-Criterion Evaluation (0–100)
            </h3>
            <p className="text-xs text-slate-400 mb-4">
              Side-by-side scores on every category-specific dimension.
            </p>
            <CriterionBarChart criteria={criteria} alternatives={alternatives} />
          </div>
        </div>
      </div>
      )}

      {/* Real-World Daily-Use Decision Guidance & Option-Level Deep Analysis (Steps 9 & 10) */}
      {showGuidanceSection && (
      <div className="space-y-4">
        <div>
          <h3 className="text-base font-bold text-slate-100 flex items-center gap-2">
            <Compass className="h-4 w-4 text-cyan-400" />
            <span>Option-by-Option Real-World Guidance &amp; Trade-Off Analysis</span>
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Daily-use performance, advantages, disadvantages, real-world benefits, limitations, suitability, long-term value, and when each option is the better choice.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {alternatives.map((alt) => (
            <div
              key={alt.name}
              className={`nexora-panel rounded-2xl p-5 space-y-4 ${
                alt.rank === 1 ? 'ring-1 ring-emerald-500/45 border-emerald-500/40' : ''
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-3.5">
                <div className="space-y-1 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex h-6 items-center rounded-full px-2.5 text-xs font-bold ${
                        alt.rank === 1
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-800 text-slate-200'
                      }`}
                    >
                      #{alt.rank} {alt.rank === 1 ? 'Recommended' : 'Alternative'}
                    </span>
                    <EvidenceBadge status={alt.evidenceStatus} />
                    {alt.hasHardConstraintViolation && (
                      <span className="rounded-full border border-rose-500/45 bg-rose-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-rose-200">
                        Constraint Violated
                      </span>
                    )}
                  </div>
                  <h4 className="text-base font-bold text-slate-100 pt-0.5">{alt.name}</h4>
                  <p className="text-xs text-slate-400 leading-relaxed">{alt.summary}</p>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-xl font-extrabold text-cyan-300">{alt.weightedScore}</div>
                  <div className="text-[10px] text-slate-400">
                    Coverage {alt.evidenceCoveragePercent ?? 0}% · Conf {alt.evidenceConfidencePercent ?? 0}%
                  </div>
                  <div className="text-[11px] text-slate-400">Risk: {alt.analysis?.riskLevel || 'Low'}</div>
                </div>
              </div>

              {/* Real-World Guidance */}
              {alt.analysis?.realWorldGuidance?.length > 0 && (
                <div className="nexora-subpanel rounded-xl p-3.5 space-y-2">
                  <div className="text-xs font-bold uppercase tracking-wider text-cyan-300">
                    Real-World Daily Use
                  </div>
                  <div className="space-y-1.5">
                    {alt.analysis.realWorldGuidance.map((item, idx) => (
                      <div key={idx} className="text-xs text-slate-300 leading-relaxed">
                        <strong className="text-slate-100">{item.aspect}:</strong> {item.detail}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Suitability, Long-Term Value & Better-Choice Situations */}
              <div className="grid grid-cols-1 gap-2.5 text-xs">
                {alt.analysis?.suitability && (
                  <div className="rounded-lg border border-indigo-500/25 bg-indigo-500/10 p-2.5 text-indigo-100">
                    <strong className="text-indigo-300">Suitability for You:</strong> {alt.analysis.suitability}
                  </div>
                )}
                {alt.analysis?.longTermValue && (
                  <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-2.5 text-slate-300">
                    <strong className="text-slate-100">Long-Term Value:</strong> {alt.analysis.longTermValue}
                  </div>
                )}
                {alt.analysis?.whenBetterChoice && (
                  <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/10 p-2.5 text-emerald-100">
                    <strong className="text-emerald-300">Better Choice When:</strong> {alt.analysis.whenBetterChoice}
                  </div>
                )}
              </div>

              {/* Pros, Cons, Benefits & Limitations/Risks */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-400">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Main Advantages
                  </div>
                  <ul className="space-y-1 text-xs text-slate-300">
                    {(alt.analysis?.pros || []).map((item, i) => (
                      <li key={i} className="flex items-start gap-1.5">
                        <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-emerald-400 shrink-0" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-rose-400">
                    <XCircle className="h-3.5 w-3.5" />
                    Disadvantages
                  </div>
                  <ul className="space-y-1 text-xs text-slate-300">
                    {(alt.analysis?.cons || []).map((item, i) => (
                      <li key={i} className="flex items-start gap-1.5">
                        <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-rose-400 shrink-0" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-cyan-400">
                    <Sparkles className="h-3.5 w-3.5" />
                    Real-World Benefits
                  </div>
                  <ul className="space-y-1 text-xs text-slate-300">
                    {(alt.analysis?.benefits || []).map((item, i) => (
                      <li key={i} className="flex items-start gap-1.5">
                        <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-cyan-400 shrink-0" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-400">
                    <ShieldAlert className="h-3.5 w-3.5" />
                    Limitations &amp; Risks
                  </div>
                  <ul className="space-y-1 text-xs text-slate-300">
                    {[...(alt.analysis?.limitations || []), ...(alt.analysis?.risks || [])]
                      .filter((v, i, arr) => arr.indexOf(v) === i)
                      .slice(0, 4)
                      .map((item, i) => (
                        <li key={i} className="flex items-start gap-1.5">
                          <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-amber-400 shrink-0" />
                          <span>{item}</span>
                        </li>
                      ))}
                  </ul>
                </div>
              </div>

              {/* Missing Info Transparency */}
              {alt.missingInformation?.length > 0 && (
                <div className="rounded-lg border border-slate-800 bg-slate-950/75 px-3 py-2 text-[11px] text-slate-400">
                  <strong className="text-slate-300">Verification Note:</strong> {alt.missingInformation.join(' ')}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
      )}

      {/* Specification & Score Matrix Table */}
      {showGuidanceSection && (
      <div className="nexora-panel rounded-2xl overflow-hidden">
        <div className="border-b border-slate-800 px-4 sm:px-5 py-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base font-bold text-slate-100">
                Specification &amp; Criterion Score Matrix
              </h3>
              <span className="rounded-full border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-300">
                {domainLabel}
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Tailored side-by-side matrix comparing {alternatives.map((a) => a.name).join(' vs ')} across {criteria.length} weighted criteria
              {allSpecKeys.length > 0 ? ` and ${allSpecKeys.length} comparison attributes` : ''}.
            </p>
          </div>

          {/* Comparison Matrix View Filters */}
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Matrix view filter">
            {[
              { id: 'all', label: 'All Rows' },
              { id: 'diffs', label: 'Key Differences' },
              { id: 'criteria', label: 'Criteria Scores' },
              { id: 'specs', label: 'Specs & Provenance' },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setMatrixFilter(f.id)}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                  matrixFilter === f.id
                    ? 'bg-cyan-500/20 border border-cyan-400/50 text-cyan-200'
                    : 'border border-slate-800 bg-slate-950/70 text-slate-400 hover:text-slate-200'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="bg-slate-950/90 text-xs font-semibold uppercase tracking-wider text-slate-300">
              <tr>
                <th className="px-3 sm:px-4 py-3.5 min-w-[155px] sm:min-w-[200px]">
                  Attribute / Criterion
                </th>
                {alternatives.map((alt) => (
                  <th key={alt.name} className="px-3 sm:px-4 py-3.5 min-w-[145px] sm:min-w-[180px]">
                    <div className="flex items-center gap-1.5">
                      <span>{alt.name}</span>
                      {alt.rank === 1 && (
                        <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                          #1
                        </span>
                      )}
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              <tr className="bg-emerald-500/10 font-semibold">
                <td className="px-3 sm:px-4 py-3 text-slate-200">Overall Weighted Score</td>
                {alternatives.map((alt) => (
                  <td key={alt.name} className="px-3 sm:px-4 py-3 text-emerald-300 font-bold">
                    {alt.weightedScore} / 100
                  </td>
                ))}
              </tr>

              {(matrixFilter !== 'criteria' && (matrixFilter !== 'diffs' || hasDistinctPrices)) && (
                <tr>
                  <td className="px-3 sm:px-4 py-3 font-medium text-slate-400">{domainCostLabel}</td>
                  {alternatives.map((alt) => (
                    <td key={alt.name} className="px-3 sm:px-4 py-3 text-slate-100 font-medium">
                      {alt.priceEstimate || 'Not specified'}
                    </td>
                  ))}
                </tr>
              )}

              {hasAnyRating && matrixFilter !== 'criteria' && matrixFilter !== 'diffs' && (
                <tr>
                  <td className="px-3 sm:px-4 py-3 font-medium text-slate-400">User Rating</td>
                  {alternatives.map((alt) => (
                    <td key={alt.name} className="px-3 sm:px-4 py-3">
                      {alt.userRating ? (
                        <div className="inline-flex items-center gap-1 text-slate-100 font-medium">
                          <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                          <span>{alt.userRating}</span>
                          {alt.reviewCount && (
                            <span className="text-xs text-slate-400">({alt.reviewCount})</span>
                          )}
                        </div>
                      ) : (
                        <span className="text-xs text-slate-500">Unavailable</span>
                      )}
                    </td>
                  ))}
                </tr>
              )}

              {matrixFilter !== 'criteria' && matrixFilter !== 'diffs' && (
                <tr>
                  <td className="px-3 sm:px-4 py-3 font-medium text-slate-400">Evidence Source &amp; Date</td>
                  {alternatives.map((alt) => (
                    <td key={alt.name} className="px-3 sm:px-4 py-3 text-xs text-slate-300">
                      <div>{alt.dataSource}</div>
                      {alt.lastVerified && (
                        <div className="text-[11px] text-slate-500">Checked: {alt.lastVerified}</div>
                      )}
                    </td>
                  ))}
                </tr>
              )}

              {visibleSpecKeys.map((specKey) => {
                const differs = specDiffMap[specKey];
                return (
                  <tr key={specKey}>
                    <td className="px-3 sm:px-4 py-3 font-medium text-slate-300">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span>{specKey}</span>
                        {differs && matrixFilter === 'all' && (
                          <span className="rounded bg-teal-500/10 border border-teal-500/30 px-1.5 py-0.5 text-[10px] font-medium text-teal-300">
                            Differs
                          </span>
                        )}
                      </div>
                    </td>
                    {alternatives.map((alt) => (
                      <td key={alt.name} className="px-3 sm:px-4 py-3 text-xs text-slate-200 leading-relaxed">
                        {alt.specs?.[specKey] || '—'}
                      </td>
                    ))}
                  </tr>
                );
              })}

              {visibleCriteria.map((c) => {
                const leaders = criterionWinners?.[c.key]?.leaders || [];
                const spreadInfo = criterionSpreadMap[c.key] || { spread: 0, maxVal: null };
                const isBiggestGap = c.key === biggestSeparatorKey && spreadInfo.spread >= 6;
                return (
                  <tr key={c.key} className="bg-slate-950/40">
                    <td className="px-3 sm:px-4 py-3 font-medium text-slate-200 align-top">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span>{c.label}</span>
                        <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[11px] font-semibold text-cyan-300">
                          {c.weightPercent}%
                        </span>
                        {isBiggestGap && (
                          <span className="rounded bg-amber-500/15 border border-amber-500/35 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300">
                            Biggest Gap ({spreadInfo.spread} pts)
                          </span>
                        )}
                      </div>
                      {c.whyItMatters && (
                        <div className="mt-0.5 text-[11px] font-normal text-slate-500 leading-snug">
                          {c.whyItMatters}
                        </div>
                      )}
                    </td>
                    {alternatives.map((alt) => {
                      const bEntry = alt.breakdown?.[c.key];
                      const appState = bEntry?.applicabilityState || 'APPLICABLE';
                      const rawVal = bEntry ? bEntry.rawScore : alt.scores?.[c.key];
                      const isWinner = rawVal !== null && rawVal !== undefined && leaders.includes(alt.name);
                      const criterionNote = alt.criteriaNotes?.[c.key] || '';
                      const deltaVsBest =
                        typeof rawVal === 'number' && typeof spreadInfo.maxVal === 'number'
                          ? rawVal - spreadInfo.maxVal
                          : null;

                      if (appState === 'NOT_APPLICABLE') {
                        return (
                          <td key={alt.name} className="px-3 sm:px-4 py-3 align-top" title={bEntry?.applicabilityReason || ''}>
                            <span className="inline-flex items-center rounded-md border border-slate-700 bg-slate-900 px-2 py-0.5 text-[11px] font-medium text-slate-400">
                              N/A (Excluded)
                            </span>
                          </td>
                        );
                      }

                      if (rawVal === null || rawVal === undefined) {
                        return (
                          <td key={alt.name} className="px-3 sm:px-4 py-3 align-top" title={bEntry?.applicabilityReason || ''}>
                            <span className="inline-flex items-center rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[11px] font-medium text-amber-300">
                              Unknown
                            </span>
                          </td>
                        );
                      }

                      const scoreTone =
                        isWinner || rawVal >= 85
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : rawVal >= 72
                          ? 'bg-cyan-500/15 text-cyan-200'
                          : 'bg-slate-800 text-slate-300';
                      const barTone = isWinner
                        ? 'bg-emerald-400'
                        : rawVal >= 75
                        ? 'bg-cyan-400'
                        : 'bg-amber-400';

                      return (
                        <td key={alt.name} className="px-3 sm:px-4 py-3 align-top" title={bEntry?.applicabilityReason || ''}>
                          <div className="space-y-1.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-bold ${scoreTone}`}
                              >
                                {rawVal}/100
                                {appState === 'UNKNOWN' && (
                                  <span className="text-[10px] font-normal text-amber-300">(Est)</span>
                                )}
                                {isWinner && <Trophy className="h-3 w-3 text-emerald-400" />}
                              </span>
                              {!isWinner && deltaVsBest !== null && deltaVsBest < 0 && (
                                <span className="text-[11px] text-slate-500">{deltaVsBest} pts</span>
                              )}
                            </div>
                            <div className="h-1.5 w-full max-w-[140px] rounded-full bg-slate-800 overflow-hidden">
                              <div
                                className={`h-full rounded-full ${barTone}`}
                                style={{ width: `${Math.max(4, Math.min(100, rawVal))}%` }}
                              />
                            </div>
                            {criterionNote && (
                              <div className="text-[11px] text-slate-400 leading-snug">{criterionNote}</div>
                            )}
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                );
              })}

              {visibleSpecKeys.length === 0 && visibleCriteria.length === 0 && (
                <tr>
                  <td colSpan={alternatives.length + 1} className="px-4 py-5 text-center text-xs text-slate-400">
                    No significant differences matched the current filter — switch to <strong className="text-slate-200">All Rows</strong> to inspect every metric.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
      )}

      {/* Verified Evidence & Citations Section (Steps 6 & 11) */}
      {showEvidenceSection && (
      <div className="nexora-panel rounded-2xl p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-cyan-400" />
            <h3 className="text-sm font-bold text-slate-100">
              Evidence &amp; Verified Source Citations
            </h3>
          </div>
          <span className="text-xs text-slate-400">
            {evidenceSummary.verifiedOptions || 0} option(s) backed by reference/live data ·{' '}
            {evidenceSummary.estimatedOptions || 0} heuristic estimate(s)
          </span>
        </div>

        {evidenceSummary.citations?.length > 0 ? (
          <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
            {evidenceSummary.citations.map((cit, idx) => (
              <div
                key={idx}
                className="nexora-subpanel flex items-start justify-between gap-3 rounded-xl p-3 text-xs"
              >
                <div className="space-y-1 min-w-0">
                  <div className="font-semibold text-slate-200 leading-snug">{cit.title}</div>
                  <div className="text-[11px] text-slate-400 flex flex-wrap gap-x-2 gap-y-0.5">
                    <span className="text-indigo-300 font-semibold">{cit.sourceType}</span>
                    {cit.optionName && <span>for {cit.optionName}</span>}
                    {cit.year && <span>({cit.year})</span>}
                    {cit.authors?.length > 0 && <span>{cit.authors.join(', ')}</span>}
                    {cit.doi && <span className="font-mono text-cyan-300">DOI: {cit.doi}</span>}
                    {cit.isOutdated && (
                      <span className="text-amber-300 font-semibold">Older Source</span>
                    )}
                  </div>
                </div>
                <a
                  href={cit.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-cyan-300 hover:bg-slate-800"
                >
                  <span>Open</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-slate-400">
            Curated specification database entries and deterministic multi-criteria calculations were used; no external academic DOIs were required or attached.
          </p>
        )}
      </div>
      )}

      {/* Personal Decision Notes */}
      {analysis.id && (
        <div className="no-print nexora-panel rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <StickyNote className="h-4 w-4 text-cyan-400" />
              <h3 className="text-sm font-bold text-slate-100">Personal Decision Notes</h3>
            </div>
            <button
              type="button"
              disabled={savingNote}
              onClick={handleSaveNote}
              className="nexora-btn-primary min-h-[36px] rounded-xl px-3.5 py-1.5 text-xs font-semibold disabled:opacity-50 cursor-pointer"
            >
              {savingNote ? 'Saving...' : 'Save Note'}
            </button>
          </div>
          <SmartTextarea
            rows={2}
            value={noteDraft}
            onChange={(e) => setNoteDraft(e.target.value)}
            placeholder="Write your own notes, shortlist reminders, or decision reasoning..."
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-xs sm:text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
          />
        </div>
      )}

      {/* Collapsible NLP & Pipeline Traceability Inspector */}
      <div className="no-print nexora-panel rounded-2xl overflow-hidden">
        <button
          type="button"
          onClick={() => setShowTrace((v) => !v)}
          className="flex w-full min-h-[52px] items-center justify-between px-5 py-4 text-left hover:bg-slate-800/40 cursor-pointer"
        >
          <div className="flex items-center gap-2">
            <Cpu className="h-4 w-4 text-cyan-400 shrink-0" />
            <span className="text-xs sm:text-sm font-bold text-slate-100">
              NLP &amp; Pipeline Execution Trace (Input → Category NLP → Evidence → Weighted Scoring)
            </span>
          </div>
          {showTrace ? <ChevronUp className="h-4 w-4 text-slate-400 shrink-0" /> : <ChevronDown className="h-4 w-4 text-slate-400 shrink-0" />}
        </button>

        {showTrace && pipelineTrace && (
          <div className="border-t border-slate-800 bg-slate-950/60 p-5 grid grid-cols-1 gap-4 md:grid-cols-2 text-xs">
            <div className="nexora-subpanel rounded-xl p-4 space-y-2">
              <h4 className="font-bold text-slate-200">Stage 2: Input Processing</h4>
              <div className="text-slate-400">
                Extracted Budget:{' '}
                <strong className="text-slate-100">{pipelineTrace.inputProcessing?.extractedBudget?.raw || 'None detected'}</strong>
              </div>
              <div>
                <span className="text-slate-400">Meaningful Tokens ({pipelineTrace.inputProcessing?.totalTokens} total):</span>
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {(pipelineTrace.inputProcessing?.meaningfulTokens || []).map((tok, i) => (
                    <span key={i} className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[11px] text-cyan-300">
                      {tok}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className="nexora-subpanel rounded-xl p-4 space-y-2">
              <h4 className="font-bold text-slate-200">Stage 3: Category NLP &amp; Weight Reasoning</h4>
              <div className="text-slate-400">
                Detected Category:{' '}
                <strong className="text-slate-100">{pipelineTrace.nlpProcessing?.intent?.domainLabel}</strong>{' '}
                ({Math.round((pipelineTrace.nlpProcessing?.intent?.domainConfidence || 0.7) * 100)}%)
              </div>
              <div className="text-slate-400">
                Decision Intent:{' '}
                <strong className="text-slate-100">{pipelineTrace.nlpProcessing?.intent?.intentLabel}</strong>
              </div>
              {pipelineTrace.nlpProcessing?.nlpAdjustments?.length > 0 && (
                <div>
                  <span className="text-slate-400">NLP Weight Adjustments:</span>
                  <ul className="mt-1 space-y-1 text-slate-300">
                    {pipelineTrace.nlpProcessing.nlpAdjustments.map((adj, i) => (
                      <li key={i}>
                        • <strong>{adj.criterion}</strong>: {adj.baseWeight} → {adj.adjustedWeight} ({adj.reason})
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            {intentAnalysis?.primaryObjective && (
              <div className="nexora-subpanel rounded-xl p-4 space-y-2 md:col-span-2">
                <h4 className="font-bold text-slate-200">Query-Adaptive Intent, Constraints &amp; Relevance Audit</h4>
                <div className="text-slate-300">
                  <strong>Primary Objective:</strong> {intentAnalysis.primaryObjective}
                </div>
                {constraintSummary?.hardConstraints?.length > 0 && (
                  <div className="text-amber-300">
                    <strong>Hard Constraints:</strong>{' '}
                    {constraintSummary.hardConstraints.map((h) => h.label).join(' · ')}
                  </div>
                )}
                {criteriaAudit?.excluded?.length > 0 && (
                  <div className="text-slate-400">
                    <strong className="text-slate-300">Excluded Criteria ({criteriaAudit.excluded.length}):</strong>{' '}
                    {criteriaAudit.excluded.map((e) => `${e.label} (${e.relevanceScore ?? 0}/100)`).join(' · ')}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

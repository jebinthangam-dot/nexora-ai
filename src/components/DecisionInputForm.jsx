import React, { useState, useEffect } from 'react';
import {
  Plus,
  Trash2,
  Sparkles,
  SlidersHorizontal,
  ArrowRight,
  Wand2,
  Radar,
} from 'lucide-react';
import { api } from '../api.js';
import { SmartInput, SmartTextarea } from './SmartInputs.jsx';

export function DecisionInputForm({ onSubmit, isLoading, refreshTrigger = null }) {
  const [title, setTitle] = useState('');
  const [alternatives, setAlternatives] = useState(['', '']);
  const [description, setDescription] = useState('');
  const [preferences, setPreferences] = useState('');
  const [askFollowUp, setAskFollowUp] = useState(true);
  const [livePreview, setLivePreview] = useState(null);
  const [learningData, setLearningData] = useState(null);
  const [criteriaMode, setCriteriaMode] = useState('ai');
  const [customCriteria, setCustomCriteria] = useState([
    { label: 'Quality & Performance', weight: 8 },
    { label: 'Cost & Value', weight: 8 },
    { label: 'Long-Term Growth / Reliability', weight: 7 },
    { label: 'Practicality & Fit', weight: 7 },
  ]);

  useEffect(() => {
    const joined = `${alternatives.join(' ')} ${description} ${preferences}`.trim();
    if (joined.length < 3) {
      setLivePreview(null);
      return;
    }
    const timer = setTimeout(() => {
      api.preview({ alternatives, description, preferences })
        .then((res) => setLivePreview(res))
        .catch(() => {});
    }, 250);
    return () => clearTimeout(timer);
  }, [alternatives, description, preferences]);

  useEffect(() => {
    const timer = setTimeout(() => {
      api.getLearningInsights({
        domain: livePreview?.domain || '',
        alternatives: alternatives.map((a) => a.trim()).filter(Boolean),
      })
        .then((res) => setLearningData(res))
        .catch(() => {});
    }, 200);
    return () => clearTimeout(timer);
  }, [livePreview?.domain, alternatives, refreshTrigger]);

  const handleLoadSuitableComparison = (pack) => {
    if (!pack?.alternatives?.length) return;
    setTitle(pack.title || '');
    setAlternatives(pack.alternatives.slice(0, 5));
    setDescription(pack.description || '');
    setPreferences(pack.preferences || '');
  };

  const handleAddPeerAlternative = (peerName) => {
    if (!peerName || alternatives.length >= 5) return;
    const emptyIdx = alternatives.findIndex((a) => !a.trim());
    if (emptyIdx >= 0) {
      setAlternatives((prev) => prev.map((a, i) => (i === emptyIdx ? peerName : a)));
    } else {
      setAlternatives((prev) => [...prev, peerName]);
    }
  };

  const handleAltChange = (index, value) => {
    setAlternatives((prev) => prev.map((item, i) => (i === index ? value : item)));
  };

  const handleAddAlternative = () => {
    if (alternatives.length < 5) {
      setAlternatives((prev) => [...prev, '']);
    }
  };

  const handleRemoveAlternative = (index) => {
    if (alternatives.length > 2) {
      setAlternatives((prev) => prev.filter((_, i) => i !== index));
    }
  };

  const handleCustomCriterionChange = (index, field, value) => {
    setCustomCriteria((prev) =>
      prev.map((c, i) => (i === index ? { ...c, [field]: value } : c))
    );
  };

  const handleAddCriterion = () => {
    if (customCriteria.length < 8) {
      setCustomCriteria((prev) => [...prev, { label: '', weight: 6 }]);
    }
  };

  const handleRemoveCriterion = (index) => {
    if (customCriteria.length > 2) {
      setCustomCriteria((prev) => prev.filter((_, i) => i !== index));
    }
  };

  const handleFormSubmit = (e) => {
    e.preventDefault();
    const cleanAlts = alternatives.map((a) => a.trim()).filter(Boolean);
    onSubmit({
      title: title.trim(),
      alternatives: cleanAlts,
      description: description.trim(),
      preferences: preferences.trim(),
      askFollowUp,
      customCriteria:
        criteriaMode === 'custom'
          ? customCriteria.filter((c) => c.label.trim().length > 0)
          : null,
    });
  };

  return (
    <form
      id="compare-section"
      onSubmit={handleFormSubmit}
      className="nexora-panel rounded-2xl p-4 sm:p-6 space-y-6"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-800 pb-4">
        <div>
          <h2 className="text-base sm:text-lg font-bold text-slate-100">
            Multi-Criteria Decision Comparison
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
            Enter 2–5 options — Nexora AI detects the category, weights criteria to your priorities, and backs the verdict with evidence.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 self-start rounded-full border border-emerald-500/35 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-300 shrink-0">
          <Sparkles className="h-3.5 w-3.5" />
          Universal Category Engine
        </span>
      </div>

      {/* Live Reactive NLP Category & Budget Preview */}
      {livePreview && (
        <div className="animate-fade-up flex flex-wrap items-center gap-2 rounded-xl border border-teal-500/30 bg-teal-500/10 px-3.5 py-2.5 text-xs">
          <Radar className="h-3.5 w-3.5 text-teal-400 shrink-0" />
          <span className="font-semibold text-slate-200">Detected Category:</span>
          <span className="rounded-full bg-slate-900 border border-teal-500/40 px-2.5 py-0.5 font-semibold text-teal-300">
            {livePreview.domainLabel}
          </span>
          <span className="rounded-full bg-slate-900 border border-slate-700 px-2.5 py-0.5 font-medium text-slate-300">
            {livePreview.intentLabel}
          </span>
          {livePreview.budget && (
            <span className="rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2.5 py-0.5 font-semibold text-emerald-300">
              Budget: {livePreview.budget.currency}{livePreview.budget.amount.toLocaleString('en-IN')}
            </span>
          )}
        </div>
      )}

      {/* Alternatives List */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="text-sm font-semibold text-slate-200">
            Options to Compare (2–5)
          </label>
          {alternatives.length < 5 && (
            <button
              type="button"
              onClick={handleAddAlternative}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/25 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Option
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {alternatives.map((alt, idx) => (
            <div key={idx} className="relative flex items-center gap-2.5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 via-teal-500 to-amber-500 text-xs font-bold text-slate-950 shadow-xs">
                {String.fromCharCode(65 + idx)}
              </span>
              <SmartInput
                type="text"
                required
                value={alt}
                onChange={(e) => handleAltChange(idx, e.target.value)}
                aria-label={`Option ${idx + 1}`}
                placeholder={`Option ${idx + 1} (e.g., ${
                  idx === 0
                    ? 'Buying a House, MCA, Air Fryer, or Laptop'
                    : idx === 1
                    ? 'Renting a Flat, MBA, Microwave, or Desktop'
                    : 'Any 3rd option to compare'
                })`}
                className="w-full min-h-[44px] rounded-xl border border-slate-700 bg-slate-950/90 px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/20"
              />
              {alternatives.length > 2 && (
                <button
                  type="button"
                  onClick={() => handleRemoveAlternative(idx)}
                  aria-label="Remove alternative"
                  className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl border border-slate-800 text-slate-400 hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-300 cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Decision Description & Preferences */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <div className="space-y-1.5">
          <label className="block text-sm font-semibold text-slate-200">
            Your Situation &amp; Requirements
          </label>
          <SmartTextarea
            rows={4}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            aria-label="Decision situation and requirements"
            placeholder="Describe any decision, situation, or budget (e.g., 'Renting vs buying a 2BHK flat in Chennai with ₹30k/mo budget', 'CS graduate choosing MCA vs MBA', or 'Air Fryer vs Microwave for quick family meals')..."
            className="w-full rounded-xl border border-slate-700 bg-slate-950/90 px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/20"
          />
        </div>

        <div className="space-y-3.5">
          <div className="space-y-1.5">
            <label className="block text-sm font-semibold text-slate-200">
              Priorities &amp; Constraints
            </label>
            <SmartInput
              type="text"
              value={preferences}
              onChange={(e) => setPreferences(e.target.value)}
              aria-label="Priorities and constraints"
              placeholder="e.g., budget fit, daily convenience, long-term value, safety"
              className="w-full min-h-[44px] rounded-xl border border-slate-700 bg-slate-950/90 px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/20"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-sm font-semibold text-slate-200">
              Comparison Title <span className="font-normal text-slate-500">(optional)</span>
            </label>
            <SmartInput
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              aria-label="Comparison title"
              placeholder="Auto-generated from your options if left blank"
              className="w-full min-h-[44px] rounded-xl border border-slate-700 bg-slate-950/90 px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/20"
            />
          </div>
        </div>
      </div>

      {/* Evaluation Criteria Mode */}
      <div className="nexora-subpanel rounded-xl p-4 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-cyan-400" />
            <span className="text-sm font-semibold text-slate-200">
              Evaluation Criteria &amp; Weighting
            </span>
          </div>

          <div className="inline-flex self-start rounded-xl border border-slate-800 bg-slate-950 p-1">
            <button
              type="button"
              onClick={() => setCriteriaMode('ai')}
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                criteriaMode === 'ai'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Wand2 className="h-3.5 w-3.5" />
              Category Auto-Criteria
            </button>
            <button
              type="button"
              onClick={() => setCriteriaMode('custom')}
              className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                criteriaMode === 'custom'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Custom Criteria
            </button>
          </div>
        </div>

        {criteriaMode === 'ai' ? (
          <p className="text-xs text-slate-400 leading-relaxed">
            Automatically selects criteria tailored to your exact decision — whether housing, education, food, home appliances, careers, cars, or tech — and explains every weight.
          </p>
        ) : (
          <div className="space-y-3">
            {customCriteria.map((c, idx) => (
              <div key={idx} className="flex flex-col sm:flex-row sm:items-center gap-3">
                <SmartInput
                  type="text"
                  value={c.label}
                  onChange={(e) => handleCustomCriterionChange(idx, 'label', e.target.value)}
                  placeholder={`Criterion ${idx + 1}`}
                  className="flex-1 min-h-[40px] rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                />
                <div className="flex items-center gap-2.5 sm:w-52">
                  <input
                    type="range"
                    min="1"
                    max="10"
                    value={c.weight}
                    onChange={(e) =>
                      handleCustomCriterionChange(idx, 'weight', Number(e.target.value))
                    }
                    className="w-full accent-cyan-400 cursor-pointer"
                  />
                  <span className="w-10 text-right text-xs font-bold text-cyan-300">
                    {c.weight}/10
                  </span>
                </div>
                {customCriteria.length > 2 && (
                  <button
                    type="button"
                    onClick={() => handleRemoveCriterion(idx)}
                    aria-label="Remove criterion"
                    className="min-h-[38px] self-start sm:self-auto rounded-lg p-2 text-slate-400 hover:bg-rose-500/10 hover:text-rose-300 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            ))}
            {customCriteria.length < 8 && (
              <button
                type="button"
                onClick={handleAddCriterion}
                className="inline-flex min-h-[36px] items-center gap-1 text-xs font-semibold text-cyan-300 hover:text-cyan-200 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Custom Criterion
              </button>
            )}
          </div>
        )}
      </div>

      {/* Follow-up & Submit Row */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pt-1">
        <label className="inline-flex items-center gap-2.5 text-xs text-slate-300 cursor-pointer">
          <input
            type="checkbox"
            checked={askFollowUp}
            onChange={(e) => setAskFollowUp(e.target.checked)}
            className="h-4 w-4 rounded accent-cyan-400"
          />
          <span>
            <strong className="text-slate-100">Ask targeted follow-up questions</strong> (budget, daily usage &amp; priority fit)
          </span>
        </label>

        <button
          type="submit"
          disabled={isLoading}
          className="nexora-btn-primary inline-flex min-h-[46px] w-full sm:w-auto items-center justify-center gap-2 rounded-xl px-6 py-3 text-sm font-semibold disabled:opacity-60 cursor-pointer"
        >
          <Sparkles className="h-4 w-4" />
          <span>
            {isLoading
              ? 'Preparing AI Worker...'
              : askFollowUp
              ? 'Continue to Personalize'
              : 'Run Evidence-Based Analysis'}
          </span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>

      {/* Learned Preferences & Suitable Comparison Suggestions */}
      {learningData &&
        (learningData.suitableComparisons?.length > 0 ||
          learningData.missingPeerAlternatives?.length > 0) && (
          <div className="rounded-xl border border-cyan-500/25 bg-cyan-500/5 p-3.5 sm:p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-cyan-200">
                <Sparkles className="h-3.5 w-3.5 text-cyan-400 shrink-0" />
                <span>
                  {learningData.learnedProfile?.totalHistoryCount > 0
                    ? `Suitable Comparisons (Learned from ${learningData.learnedProfile.totalHistoryCount} past comparison${
                        learningData.learnedProfile.totalHistoryCount > 1 ? 's' : ''
                      })`
                    : 'Suitable Benchmark Comparisons'}
                </span>
              </div>
              {learningData.learnedProfile?.learnedCriteriaPriors?.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="text-slate-400">Learned focus:</span>
                  {learningData.learnedProfile.learnedCriteriaPriors.slice(0, 3).map((p) => (
                    <span
                      key={p.key}
                      className="rounded-full border border-teal-500/35 bg-teal-500/15 px-2 py-0.5 text-teal-200"
                    >
                      {p.label} ({p.avgPercent}%)
                    </span>
                  ))}
                </div>
              )}
            </div>

            {learningData.missingPeerAlternatives?.length > 0 && alternatives.length < 5 && (
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="text-slate-400">Add a strong contender:</span>
                {learningData.missingPeerAlternatives.map((peer) => (
                  <button
                    key={peer.name}
                    type="button"
                    onClick={() => handleAddPeerAlternative(peer.name)}
                    title={peer.reason}
                    className="inline-flex items-center gap-1 rounded-full border border-emerald-500/35 bg-emerald-500/10 hover:bg-emerald-500/20 px-2.5 py-1 text-[11px] font-medium text-emerald-200 cursor-pointer"
                  >
                    <Plus className="h-3 w-3" />
                    <span>{peer.name}</span>
                    {peer.priceEstimate && <span className="text-emerald-300/75">({peer.priceEstimate})</span>}
                  </button>
                ))}
              </div>
            )}

            {learningData.suitableComparisons?.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {learningData.suitableComparisons.map((pack) => (
                  <button
                    key={pack.title}
                    type="button"
                    onClick={() => handleLoadSuitableComparison(pack)}
                    className="text-left rounded-xl border border-slate-800 bg-slate-950/70 hover:bg-slate-900 hover:border-cyan-500/40 p-3 transition-colors cursor-pointer space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-teal-300">
                        {pack.domainLabel}
                      </span>
                      <span className="text-[10px] text-amber-300 font-medium">Load →</span>
                    </div>
                    <div className="text-xs font-semibold text-slate-100 truncate">{pack.title}</div>
                    <p className="text-[11px] text-slate-400 line-clamp-2">{pack.reason}</p>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
    </form>
  );
}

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

export function DecisionInputForm({ onSubmit, isLoading }) {
  const [title, setTitle] = useState('');
  const [alternatives, setAlternatives] = useState(['', '']);
  const [description, setDescription] = useState('');
  const [preferences, setPreferences] = useState('');
  const [askFollowUp, setAskFollowUp] = useState(true);
  const [livePreview, setLivePreview] = useState(null);
  const [criteriaMode, setCriteriaMode] = useState('ai'); // 'ai' | 'custom'

  // Live reactive sector & budget detection while user types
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
  const [customCriteria, setCustomCriteria] = useState([
    { label: 'Quality & Performance', weight: 8 },
    { label: 'Cost & Value', weight: 8 },
    { label: 'Long-Term Growth / Reliability', weight: 7 },
    { label: 'Practicality & Fit', weight: 7 },
  ]);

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
      onSubmit={handleFormSubmit}
      className="nexora-glass-card rounded-2xl p-6 space-y-6"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            Enter Options & Decision Context
          </h2>
          <p className="text-sm text-slate-500">
            Enter any two or more options (e.g., MCA vs MBA, smartphones, cars, career choices) — Nexora AI researches, personalizes, and explains which fits you best.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 self-start rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
          <Sparkles className="h-3.5 w-3.5" />
          All-Sector AI Research
        </span>
      </div>

      {/* Live Reactive NLP Sector & Budget Preview */}
      {livePreview && (
        <div className="animate-fade-up flex flex-wrap items-center gap-2 rounded-xl border border-indigo-100 bg-indigo-50/60 px-3.5 py-2 text-xs">
          <Radar className="h-3.5 w-3.5 text-indigo-600 shrink-0" />
          <span className="font-semibold text-indigo-900">Live Sector Detection:</span>
          <span className="rounded-full bg-white px-2.5 py-0.5 font-semibold text-indigo-700 border border-indigo-200">
            {livePreview.domainLabel}
          </span>
          <span className="rounded-full bg-white px-2.5 py-0.5 font-medium text-slate-700 border border-slate-200">
            {livePreview.intentLabel}
          </span>
          {livePreview.budget && (
            <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 font-semibold text-emerald-800">
              Budget: {livePreview.budget.currency}{livePreview.budget.amount.toLocaleString('en-IN')}
            </span>
          )}
        </div>
      )}

      {/* Alternatives List */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <label className="text-sm font-semibold text-slate-800">
            Options to Compare (2–5)
          </label>
          {alternatives.length < 5 && (
            <button
              type="button"
              onClick={handleAddAlternative}
              className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Option
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {alternatives.map((alt, idx) => (
            <div key={idx} className="relative flex items-center gap-2">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-fuchsia-600 via-indigo-600 to-cyan-500 text-xs font-bold text-white shadow-xs">
                {String.fromCharCode(65 + idx)}
              </span>
              <input
                type="text"
                required
                value={alt}
                onChange={(e) => handleAltChange(idx, e.target.value)}
                placeholder={`Option ${idx + 1} (e.g., ${idx === 0 ? 'MCA' : 'MBA'})`}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
              {alternatives.length > 2 && (
                <button
                  type="button"
                  onClick={() => handleRemoveAlternative(idx)}
                  aria-label="Remove alternative"
                  className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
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
          <label className="block text-sm font-semibold text-slate-800">
            Your Situation / Background
          </label>
          <textarea
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe your situation or budget (e.g., 'I am from a CS background choosing between MCA and MBA' or 'Need a 5G phone under ₹70,000')..."
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>

        <div className="space-y-3">
          <div className="space-y-1.5">
            <label className="block text-sm font-semibold text-slate-800">
              Preferences & Priorities
            </label>
            <input
              type="text"
              value={preferences}
              onChange={(e) => setPreferences(e.target.value)}
              placeholder="e.g., coding career, low fees, battery life, high ROI"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-sm font-semibold text-slate-800">
              Decision Title <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Auto-generated from options if left blank"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>
        </div>
      </div>

      {/* Evaluation Criteria Mode */}
      <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-indigo-600" />
            <span className="text-sm font-semibold text-slate-800">
              Evaluation Criteria & Weighting
            </span>
          </div>

          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
            <button
              type="button"
              onClick={() => setCriteriaMode('ai')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                criteriaMode === 'ai'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Wand2 className="h-3.5 w-3.5" />
              AI Auto-Extract
            </button>
            <button
              type="button"
              onClick={() => setCriteriaMode('custom')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                criteriaMode === 'custom'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Custom Criteria
            </button>
          </div>
        </div>

        {criteriaMode === 'ai' ? (
          <p className="text-xs text-slate-600 leading-relaxed">
            Nexora AI automatically detects the domain, extracts relevant criteria, and assigns weights from your situation. You can also fine-tune weights live in the results below.
          </p>
        ) : (
          <div className="space-y-3">
            {customCriteria.map((c, idx) => (
              <div key={idx} className="flex flex-wrap sm:flex-nowrap items-center gap-3">
                <input
                  type="text"
                  value={c.label}
                  onChange={(e) => handleCustomCriterionChange(idx, 'label', e.target.value)}
                  placeholder={`Criterion ${idx + 1}`}
                  className="flex-1 min-w-[160px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                />
                <div className="flex items-center gap-2 w-48">
                  <input
                    type="range"
                    min="1"
                    max="10"
                    value={c.weight}
                    onChange={(e) =>
                      handleCustomCriterionChange(idx, 'weight', Number(e.target.value))
                    }
                    className="w-full accent-indigo-600"
                  />
                  <span className="w-10 text-right text-xs font-bold text-indigo-700">
                    {c.weight}/10
                  </span>
                </div>
                {customCriteria.length > 2 && (
                  <button
                    type="button"
                    onClick={() => handleRemoveCriterion(idx)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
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
                className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-700 hover:text-indigo-800"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Custom Criterion
              </button>
            )}
          </div>
        )}
      </div>

      {/* Follow-up & Submit Row */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pt-2">
        <label className="inline-flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={askFollowUp}
            onChange={(e) => setAskFollowUp(e.target.checked)}
            className="h-4 w-4 rounded accent-indigo-600"
          />
          <span>
            <strong>Ask personalized follow-up questions</strong> (background, goals & coding/budget fit)
          </span>
        </label>

        <button
          type="submit"
          disabled={isLoading}
          className="nexora-btn-primary inline-flex items-center justify-center gap-2 rounded-xl px-6 py-3 text-sm font-semibold disabled:opacity-60 cursor-pointer"
        >
          <Sparkles className="h-4 w-4" />
          {isLoading
            ? 'Preparing AI Worker...'
            : askFollowUp
            ? 'Continue to Personalize'
            : 'Run Nexora AI Analysis'}
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </form>
  );
}

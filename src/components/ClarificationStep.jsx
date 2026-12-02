import React, { useState } from 'react';
import { HelpCircle, Sparkles, ArrowRight, ArrowLeft, SkipForward } from 'lucide-react';

export function ClarificationStep({
  clarifyData,
  initialAnswers = {},
  onConfirm,
  onSkip,
  onBack,
  isLoading,
}) {
  const [answers, setAnswers] = useState(initialAnswers);

  if (!clarifyData?.questions?.length) return null;

  const handleSelectOption = (questionId, optionText) => {
    setAnswers((prev) => ({
      ...prev,
      [questionId]: prev[questionId] === optionText ? '' : optionText,
    }));
  };

  const handleCustomInput = (questionId, text) => {
    setAnswers((prev) => ({
      ...prev,
      [questionId]: text,
    }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    onConfirm(answers);
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="nexora-glass-card rounded-2xl p-6 space-y-6"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-indigo-700">
            <HelpCircle className="h-4 w-4" />
            <span>Step 2 — Personalized Context Questions ({clarifyData.domainLabel})</span>
          </div>
          <h2 className="mt-1 text-lg font-bold text-slate-900">
            Tell Nexora AI about yourself before deciding:{' '}
            <span className="text-indigo-700">{clarifyData.alternatives.join(' vs ')}</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Your background & goals directly shape which option fits you best (for example, a CS background changes MCA vs MBA recommendations) and generate personalized explanations for every option.
          </p>
        </div>

        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1 self-start rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Edit Options
        </button>
      </div>

      <div className="space-y-5">
        {clarifyData.questions.map((q, idx) => (
          <div
            key={q.id}
            className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 space-y-3"
          >
            <div className="text-sm font-semibold text-slate-900">
              {idx + 1}. {q.question}
            </div>

            <div className="flex flex-wrap gap-2">
              {q.options.map((opt) => {
                const selected = answers[q.id] === opt;
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => handleSelectOption(q.id, opt)}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-medium text-left transition cursor-pointer ${
                      selected
                        ? 'border-indigo-600 bg-indigo-600 text-white shadow-xs'
                        : 'border-slate-300 bg-white text-slate-700 hover:border-indigo-300 hover:bg-indigo-50'
                    }`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>

            {q.allowCustom && (
              <input
                type="text"
                value={answers[q.id] || ''}
                onChange={(e) => handleCustomInput(q.id, e.target.value)}
                placeholder="Or type your own answer in your own words (Thanglish / English)..."
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none"
              />
            )}
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
        <button
          type="button"
          onClick={onSkip}
          disabled={isLoading}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <SkipForward className="h-3.5 w-3.5" />
          Skip Questions & Compare Directly
        </button>

        <button
          type="submit"
          disabled={isLoading}
          className="nexora-btn-primary inline-flex items-center gap-2 rounded-xl px-6 py-2.5 text-sm font-semibold disabled:opacity-60 cursor-pointer"
        >
          <Sparkles className="h-4 w-4" />
          {isLoading ? 'Running AI Worker...' : 'Get Personalized Recommendation'}
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </form>
  );
}

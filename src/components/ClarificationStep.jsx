import React, { useState, useEffect } from 'react';
import {
  HelpCircle,
  Sparkles,
  ArrowRight,
  ArrowLeft,
  SkipForward,
  SlidersHorizontal,
  ShieldAlert,
  Plus,
  Trash2,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  Lock,
} from 'lucide-react';
import { SmartInput } from './SmartInputs.jsx';

export function ClarificationStep({
  clarifyData,
  initialAnswers = {},
  onConfirm,
  onSkip,
  onBack,
  isLoading,
}) {
  const [answers, setAnswers] = useState(initialAnswers);
  const [reviewedCriteria, setReviewedCriteria] = useState([]);
  const [criteriaModified, setCriteriaModified] = useState(false);
  const [newCritLabel, setNewCritLabel] = useState('');
  const [userHardConstraints, setUserHardConstraints] = useState([]);
  const [newConstraintText, setNewConstraintText] = useState('');
  const [showAdvancedAudit, setShowAdvancedAudit] = useState(false);

  useEffect(() => {
    setReviewedCriteria(clarifyData?.criteriaPreview?.selected || []);
    setCriteriaModified(false);
    setUserHardConstraints([]);
  }, [clarifyData]);

  if (!clarifyData || (!clarifyData.questions?.length && !clarifyData.criteriaPreview?.selected?.length)) {
    return null;
  }

  const excludedCriteria = clarifyData.criteriaPreview?.excluded || [];
  const constraintSummary = clarifyData.constraintSummary || {};
  const intentAnalysis = clarifyData.intentAnalysis || {};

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

  const handleCriterionWeight = (key, val) => {
    setCriteriaModified(true);
    setReviewedCriteria((prev) =>
      prev.map((c) => (c.key === key ? { ...c, weight: Number(val) } : c))
    );
  };

  const handleToggleMandatory = (key) => {
    setCriteriaModified(true);
    setReviewedCriteria((prev) =>
      prev.map((c) => (c.key === key ? { ...c, mandatory: !c.mandatory } : c))
    );
  };

  const handleRemoveCriterion = (key) => {
    if (reviewedCriteria.length <= 2) return;
    setCriteriaModified(true);
    setReviewedCriteria((prev) => prev.filter((c) => c.key !== key));
  };

  const handleRestoreExcluded = (crit) => {
    if (reviewedCriteria.some((c) => c.key === crit.key)) return;
    setCriteriaModified(true);
    setReviewedCriteria((prev) => [
      ...prev,
      { ...crit, weight: crit.weight || 6, origin: 'user_requested', included: true },
    ]);
  };

  const handleAddCriterion = () => {
    const clean = newCritLabel.trim();
    if (!clean) return;
    const key = clean.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
    if (!key || reviewedCriteria.some((c) => c.key === key)) return;
    setCriteriaModified(true);
    setReviewedCriteria((prev) => [
      ...prev,
      {
        id: key,
        key,
        label: clean,
        weight: 8,
        relevanceScore: 95,
        relevanceBand: 'directly_relevant',
        reasonForInclusion: 'Added manually during Query-Specific Criteria Review.',
        origin: 'user_requested',
        mandatory: false,
      },
    ]);
    setNewCritLabel('');
  };

  const handleAddConstraint = () => {
    const clean = newConstraintText.trim();
    if (!clean) return;
    if (!userHardConstraints.includes(clean)) {
      setUserHardConstraints((prev) => [...prev, clean]);
    }
    setNewConstraintText('');
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    onConfirm(
      answers,
      criteriaModified ? reviewedCriteria : null,
      userHardConstraints
    );
  };

  return (
    <form
      id="compare-section"
      onSubmit={handleSubmit}
      className="nexora-panel rounded-2xl p-4 sm:p-6 space-y-6"
    >
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 border-b border-slate-800 pb-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-cyan-400">
            <HelpCircle className="h-4 w-4 shrink-0" />
            <span>Step 2 — Criteria Review &amp; Query-Specific Personalize ({clarifyData.domainLabel})</span>
            {(clarifyData.isPairSpecific || clarifyData.isLlmTailored) && (
              <span className="rounded-full border border-emerald-500/35 bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-bold text-emerald-300">
                {clarifyData.isLlmTailored ? 'AI Query-Tailored' : 'Tailored to Options'}
              </span>
            )}
          </div>
          <h2 className="mt-1 text-base sm:text-lg font-bold text-slate-100">
            {intentAnalysis.primaryObjective || `Tailor recommendation for: ${clarifyData.alternatives.join(' vs ')}`}
          </h2>
          <p className="text-xs text-slate-400">
            Review the criteria NEXORA selected for this specific decision, mark mandatory requirements, or adjust follow-ups before scoring.
          </p>
          {clarifyData.detectedContext?.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <span className="text-[11px] font-semibold text-slate-400">Understood from query:</span>
              {clarifyData.detectedContext.map((item) => (
                <span
                  key={item}
                  className="rounded-full border border-indigo-500/35 bg-indigo-500/15 px-2.5 py-0.5 text-[11px] font-medium text-indigo-200"
                >
                  {item}
                </span>
              ))}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 self-start rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:bg-slate-800 cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Edit Options
        </button>
      </div>

      {/* Query-Specific Criteria & Hard Constraints Review (Section 8) */}
      {reviewedCriteria.length > 0 && (
        <div className="nexora-subpanel rounded-xl p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-cyan-300">
              <SlidersHorizontal className="h-4 w-4" />
              <span>Query-Specific Criteria Review ({reviewedCriteria.length} Active)</span>
            </div>
            {clarifyData.skipSuggested && (
              <button
                type="button"
                onClick={() => onSkip(criteriaModified ? reviewedCriteria : null, userHardConstraints)}
                disabled={isLoading}
                className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-1 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/25 cursor-pointer"
              >
                <Sparkles className="h-3 w-3" />
                Sufficient Context — Run Now
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
            {reviewedCriteria.map((c) => (
              <div
                key={c.key}
                className={`rounded-xl border p-3 space-y-2 ${
                  c.mandatory
                    ? 'border-amber-500/45 bg-amber-500/10'
                    : 'border-slate-800 bg-slate-950/75'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs font-bold text-slate-100">{c.label}</span>
                      {typeof c.relevanceScore === 'number' && (
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            c.relevanceBand === 'conditional'
                              ? 'bg-amber-500/20 text-amber-300'
                              : 'bg-emerald-500/15 text-emerald-300'
                          }`}
                        >
                          {c.relevanceScore}% fit
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-400 leading-snug">
                      {c.reasonForInclusion || c.description}
                    </p>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleToggleMandatory(c.key)}
                      title="Mark as mandatory hard constraint"
                      className={`inline-flex min-h-[28px] items-center gap-1 rounded-lg border px-2 py-0.5 text-[10px] font-semibold cursor-pointer ${
                        c.mandatory
                          ? 'border-amber-400 bg-amber-500/25 text-amber-200'
                          : 'border-slate-700 bg-slate-900 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <Lock className="h-3 w-3" />
                      {c.mandatory ? 'Mandatory' : 'Pref'}
                    </button>
                    {reviewedCriteria.length > 2 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveCriterion(c.key)}
                        aria-label={`Remove ${c.label}`}
                        className="min-h-[28px] min-w-[28px] flex items-center justify-center rounded-lg text-slate-400 hover:bg-rose-500/15 hover:text-rose-300 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-slate-400">Priority:</span>
                  <input
                    type="range"
                    min="1"
                    max="10"
                    step="0.5"
                    value={c.weight}
                    onChange={(e) => handleCriterionWeight(c.key, e.target.value)}
                    className="flex-1 accent-cyan-400 cursor-pointer"
                  />
                  <span className="w-10 text-right text-xs font-bold text-cyan-300">{c.weight}/10</span>
                </div>
              </div>
            ))}
          </div>

          {/* Add Criterion + Add Mandatory Hard Constraint */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 pt-1">
            <div className="flex items-center gap-2">
              <SmartInput
                type="text"
                value={newCritLabel}
                onChange={(e) => setNewCritLabel(e.target.value)}
                placeholder="Add metric (e.g., Service Network, OIS)..."
                className="flex-1 min-h-[38px] rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={handleAddCriterion}
                className="inline-flex min-h-[38px] shrink-0 items-center gap-1 rounded-xl border border-cyan-500/40 bg-cyan-500/15 px-3 py-1.5 text-xs font-semibold text-cyan-300 hover:bg-cyan-500/25 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Metric
              </button>
            </div>

            <div className="flex items-center gap-2">
              <SmartInput
                type="text"
                value={newConstraintText}
                onChange={(e) => setNewConstraintText(e.target.value)}
                placeholder="Add hard requirement (e.g., 5G support)..."
                className="flex-1 min-h-[38px] rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={handleAddConstraint}
                className="inline-flex min-h-[38px] shrink-0 items-center gap-1 rounded-xl border border-amber-500/40 bg-amber-500/15 px-3 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/25 cursor-pointer"
              >
                <ShieldAlert className="h-3.5 w-3.5" />
                Mandatory
              </button>
            </div>
          </div>

          {/* Active Hard Constraints & Progressive Disclosure Audit */}
          {(constraintSummary.hardConstraints?.length > 0 || userHardConstraints.length > 0) && (
            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <span className="font-semibold text-amber-300">Mandatory Constraints:</span>
              {[...(constraintSummary.hardConstraints || []).map((h) => h.label), ...userHardConstraints].map((lbl, idx) => (
                <span key={idx} className="rounded-full border border-amber-500/35 bg-amber-500/10 px-2.5 py-0.5 text-amber-200">
                  {lbl}
                </span>
              ))}
            </div>
          )}

          {(excludedCriteria.length > 0 || constraintSummary.inferredAssumptions?.length > 0) && (
            <div>
              <button
                type="button"
                onClick={() => setShowAdvancedAudit((v) => !v)}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-400 hover:text-cyan-300 cursor-pointer"
              >
                {showAdvancedAudit ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                <span>
                  {showAdvancedAudit ? 'Hide' : 'Show'} Excluded Criteria ({excludedCriteria.length}) &amp; Inferred Assumptions
                </span>
              </button>

              {showAdvancedAudit && (
                <div className="mt-2.5 grid grid-cols-1 gap-3 sm:grid-cols-2 rounded-xl border border-slate-800 bg-slate-950/70 p-3 text-[11px]">
                  <div className="space-y-1.5">
                    <div className="font-bold text-slate-300">Filtered Out (Low Query Relevance)</div>
                    {excludedCriteria.length > 0 ? (
                      excludedCriteria.map((ex) => (
                        <div key={ex.key} className="flex items-start justify-between gap-2 text-slate-400">
                          <span>
                            <strong className="text-slate-300">{ex.label}:</strong> {ex.relevanceDecisionReason}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleRestoreExcluded(ex)}
                            className="inline-flex shrink-0 items-center gap-0.5 rounded border border-slate-700 px-1.5 py-0.5 text-[10px] text-cyan-300 hover:bg-slate-800 cursor-pointer"
                          >
                            <RotateCcw className="h-2.5 w-2.5" />
                            Include
                          </button>
                        </div>
                      ))
                    ) : (
                      <div className="text-slate-500">All candidate criteria passed relevance filtering.</div>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <div className="font-bold text-slate-300">Unconfirmed Inferred Assumptions &amp; Unknowns</div>
                    {(constraintSummary.inferredAssumptions || []).length > 0 ? (
                      constraintSummary.inferredAssumptions.map((a) => (
                        <div key={a.id} className="text-slate-400">• {a.label}</div>
                      ))
                    ) : (
                      <div className="text-slate-500">No unconfirmed assumptions required.</div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Query-Specific Follow-up Questions */}
      {clarifyData.questions?.length > 0 && (
        <div className="space-y-4">
          {clarifyData.questions.map((q, idx) => (
            <div
              key={q.id}
              className="nexora-subpanel rounded-xl p-4 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-sm font-semibold text-slate-100">
                  {idx + 1}. {q.question}
                </div>
                {q.affectsCriteria?.length > 0 && (
                  <span className="rounded-full border border-slate-700 bg-slate-900 px-2.5 py-0.5 text-[10px] font-semibold text-cyan-300">
                    Tunes: {q.affectsCriteria.join(', ')}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                {q.options.map((opt) => {
                  const selected = answers[q.id] === opt;
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => handleSelectOption(q.id, opt)}
                      className={`min-h-[38px] rounded-xl border px-3.5 py-2 text-xs font-medium text-left transition cursor-pointer ${
                        selected
                          ? 'border-emerald-400 bg-emerald-600 text-white shadow-xs'
                          : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-teal-500/60 hover:bg-slate-800'
                      }`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>

              {q.allowCustom && (
                <SmartInput
                  type="text"
                  value={answers[q.id] || ''}
                  onChange={(e) => handleCustomInput(q.id, e.target.value)}
                  placeholder="Or enter your specific requirement or preference..."
                  className="w-full min-h-[42px] rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-xs sm:text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                />
              )}
            </div>
          ))}
        </div>
      )}

      <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3 pt-2 border-t border-slate-800">
        <button
          type="button"
          onClick={() => onSkip(criteriaModified ? reviewedCriteria : null, userHardConstraints)}
          disabled={isLoading}
          className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-xs font-semibold text-slate-300 hover:bg-slate-800 cursor-pointer"
        >
          <SkipForward className="h-3.5 w-3.5" />
          Skip Questions &amp; Run Analysis
        </button>

        <button
          type="submit"
          disabled={isLoading}
          className="nexora-btn-primary inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-2 rounded-xl px-6 py-2.5 text-sm font-semibold disabled:opacity-60 cursor-pointer"
        >
          <Sparkles className="h-4 w-4" />
          <span>{isLoading ? 'Running AI Worker...' : 'Generate Decision Report'}</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </form>
  );
}

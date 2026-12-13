/**
 * Query-Adaptive Intelligence Engine — Module 3: Relevance Engine
 * Evaluates every candidate criterion (0–100) using semantic objective alignment,
 * use-case coupling, explicit user preferences, domain importance, and decision differentiation.
 * Excludes low-relevance (<40) criteria and preserves transparent audit rationales.
 */

export const RELEVANCE_THRESHOLDS = {
  DIRECTLY_RELEVANT: 80,
  RELEVANT: 60,
  CONDITIONAL: 40,
};

function tokenizeSet(text = '') {
  return new Set(
    String(text || '')
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((t) => t.length >= 3)
  );
}

const RELATED_CONCEPT_GROUPS = [
  ['camera', 'photo', 'photography', 'portrait', 'low-light', 'night', 'stabilization', 'ois', 'video', 'selfie', 'lens', 'megapixel'],
  ['iot', 'telemetry', 'write', 'throughput', 'ingestion', 'time-series', 'sharding', 'replication', 'storage', 'compression', 'query'],
  ['mca', 'mba', 'bsc', 'bca', 'eligibility', 'curriculum', 'placement', 'placements', 'fees', 'roi', 'entrance', 'exam', 'career'],
  ['budget', 'price', 'cost', 'value', 'fees', 'roi', 'premium', 'affordable', 'cheap', 'under'],
  ['battery', 'charging', 'endurance', 'mileage', 'range', 'efficiency', 'ev', 'commute'],
  ['gaming', 'fps', 'gpu', '3d', 'cad', 'rendering', 'processor', 'performance', 'ram', 'thermal'],
  ['safety', 'ncap', 'claim', 'efficacy', 'clinical', 'risk', 'side', 'acid', 'compliance'],
];

function semanticClusterOverlap(queryTokens, critTokens) {
  let overlap = 0;
  for (const t of critTokens) {
    if (queryTokens.has(t)) overlap += 1;
  }
  let clusterHits = 0;
  for (const group of RELATED_CONCEPT_GROUPS) {
    const qInGroup = group.some((g) => queryTokens.has(g));
    const cInGroup = group.some((g) => critTokens.has(g));
    if (qInGroup && cInGroup) clusterHits += 1;
  }
  return { overlap, clusterHits };
}

/**
 * Scores and filters candidate criteria according to configurable relevance thresholds.
 */
export function evaluateCriteriaRelevance({
  candidateCriteria = [],
  intentAnalysis,
  inputStage,
  thresholds = RELEVANCE_THRESHOLDS,
  includeConditional = true,
} = {}) {
  const queryBlob = [
    intentAnalysis?.primaryObjective || '',
    intentAnalysis?.intendedUseCase || '',
    inputStage?.cleanedDescription || '',
    inputStage?.cleanedPreferences || '',
    ...(intentAnalysis?.technicalRequirements || []),
  ].join(' ');
  const queryTokens = tokenizeSet(queryBlob);
  const hasSpecificUseCase =
    Boolean(intentAnalysis?.explicitInformation?.intendedUseCase) &&
    intentAnalysis?.explicitInformation?.intendedUseCase !== inputStage?.cleanedDescription?.slice(0, 90);

  const selected = [];
  const conditional = [];
  const excluded = [];

  for (const cand of candidateCriteria) {
    const critBlob = `${cand.label} ${cand.description} ${cand.reasonForInclusion || ''}`;
    const critTokens = tokenizeSet(critBlob);
    const { overlap, clusterHits } = semanticClusterOverlap(queryTokens, critTokens);

    let score = typeof cand.relevanceScoreHint === 'number' ? cand.relevanceScoreHint : 62;

    if (cand.origin === 'user_requested' || cand.mandatory) {
      score = Math.max(score, 90);
    } else if (typeof cand.relevanceScoreHint !== 'number') {
      // Combine direct token overlap, semantic concept cluster match, and baseline importance
      const baseDomainSignal = Math.min(20, (Number(cand.weight) || 6) * 2.1);
      score = 48 + baseDomainSignal + Math.min(18, overlap * 7) + Math.min(18, clusterHits * 9);

      // Penalize niche unrequested dimensions when user gave a sharply focused query
      if (hasSpecificUseCase && overlap === 0 && clusterHits === 0 && (Number(cand.weight) || 6) <= 6.5) {
        score -= 16;
      }
      // Elevate cost/value when explicit budget exists
      if (intentAnalysis?.budget && ['value', 'cost', 'financial'].includes(cand.key)) {
        score += 14;
      }
    }

    score = Math.max(5, Math.min(100, Math.round(score)));

    let band = 'excluded';
    let bandLabel = 'Excluded (<40)';
    if (score >= thresholds.DIRECTLY_RELEVANT) {
      band = 'directly_relevant';
      bandLabel = 'Directly Relevant (80–100)';
    } else if (score >= thresholds.RELEVANT) {
      band = 'relevant';
      bandLabel = 'Relevant (60–79)';
    } else if (score >= thresholds.CONDITIONAL) {
      band = 'conditional';
      bandLabel = 'Conditional (40–59)';
    }

    // Borderline context check (40-59): keep only if no direct contradictions and adds practical value
    const borderlineRetained =
      band === 'conditional' &&
      (includeConditional || cand.mandatory || overlap > 0 || clusterHits > 0);

    const decisionReason =
      band === 'excluded'
        ? `Excluded (${score}/100): minimal practical impact on "${intentAnalysis?.intendedUseCase || intentAnalysis?.domainLabel}".`
        : band === 'conditional'
        ? borderlineRetained
          ? `Included as conditional context (${score}/100) — secondary trade-off for this decision.`
          : `Excluded borderline criterion (${score}/100) to keep comparison focused.`
        : `Retained (${score}/100, ${bandLabel}) — ${cand.reasonForInclusion || cand.description}`;

    const enriched = {
      ...cand,
      relevanceScore: score,
      relevanceBand: band,
      relevanceLabel: bandLabel,
      included: band === 'directly_relevant' || band === 'relevant' || borderlineRetained,
      relevanceDecisionReason: decisionReason,
    };

    if (!enriched.included) {
      excluded.push(enriched);
    } else {
      if (band === 'conditional') conditional.push(enriched);
      selected.push(enriched);
    }
  }

  // Guarantee at least top 2 criteria remain if strict filter excluded too aggressively
  if (selected.length < 2 && excluded.length > 0) {
    const rescued = [...excluded].sort((a, b) => b.relevanceScore - a.relevanceScore).slice(0, 2 - selected.length);
    for (const r of rescued) {
      r.included = true;
      r.relevanceDecisionReason = `Retained as safety floor (${r.relevanceScore}/100) so at least 2 criteria can be compared.`;
      selected.push(r);
      const idx = excluded.indexOf(r);
      if (idx >= 0) excluded.splice(idx, 1);
    }
  }

  return {
    selectedCriteria: selected,
    conditionalCriteria: conditional,
    excludedCriteria: excluded,
    thresholdsUsed: thresholds,
  };
}

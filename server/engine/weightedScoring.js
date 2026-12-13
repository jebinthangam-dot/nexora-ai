/**
 * Stage 9: Deterministic Weighted Scoring Module
 * Preserves 100% weight normalization & reproducible weighted sums while cleanly separating:
 * 1. preferenceScore (weighted preference match across APPLICABLE scored criteria)
 * 2. evidenceCoveragePercent (share of criterion weight backed by grounded/non-unknown data)
 * 3. evidenceConfidencePercent (source quality, freshness, verification, agreement & coverage)
 *
 * Never treats NOT_APPLICABLE or missing/UNKNOWN data as a 0 score.
 * Ranks compliant alternatives ahead of options that violate mandatory HARD constraints.
 */

import { APPLICABILITY_STATE } from './applicabilityEngine.js';

function computeEvidenceConfidence({ alt, evidenceCoveragePercent }) {
  let qualityScore = 45;
  if (alt.evidenceStatus === 'verified_kb') qualityScore = 88;
  else if (alt.evidenceStatus === 'live_evidence') qualityScore = 80;
  else if (alt.evidenceStatus === 'llm_synthesized') qualityScore = 76;

  const citations = Array.isArray(alt.citations) ? alt.citations : [];
  const outdatedCount = citations.filter((c) => c.isOutdated).length;
  const freshBonus = citations.length > 0 && outdatedCount === 0 ? 6 : 0;
  const outdatedPenalty = outdatedCount * 5;
  const specCount = Object.keys(alt.specs || {}).length;
  const specBonus = Math.min(8, specCount);

  const combined =
    qualityScore * 0.55 +
    evidenceCoveragePercent * 0.35 +
    freshBonus +
    specBonus -
    outdatedPenalty;

  return Math.max(25, Math.min(97, Math.round(combined)));
}

export function computeWeightedScoring({
  analyzedAlternatives = [],
  criteria = [],
  applicabilityMatrix = null,
  constraintResultsByAlt = {},
}) {
  const safeCriteria = criteria.map((c) => ({
    ...c,
    weight: Math.max(0.1, Number(c.weight) || 5),
  }));

  const totalWeight = safeCriteria.reduce((sum, c) => sum + c.weight, 0) || 1;

  // Weight assignment (normalized weights summing to 100%)
  const normalizedCriteria = safeCriteria.map((c) => ({
    ...c,
    normalizedWeight: c.weight / totalWeight,
    weightPercent: Math.round((c.weight / totalWeight) * 1000) / 10,
  }));

  // Min and max per criterion across APPLICABLE scored alternatives for relative spread inspection
  const ranges = {};
  for (const c of normalizedCriteria) {
    const values = analyzedAlternatives
      .filter((alt) => {
        const state = applicabilityMatrix?.[alt.name]?.[c.key]?.state;
        const val = alt.scores?.[c.key];
        return state !== APPLICABILITY_STATE.NOT_APPLICABLE && val !== null && val !== undefined && !Number.isNaN(Number(val));
      })
      .map((alt) => Number(alt.scores[c.key]));

    ranges[c.key] = values.length > 0
      ? { min: Math.min(...values), max: Math.max(...values) }
      : { min: 0, max: 100 };
  }

  const scoredAlternatives = analyzedAlternatives.map((alt) => {
    let weightedSum = 0;
    let applicableNormalizedWeight = 0;
    let groundedEvidenceWeight = 0;
    let relativeSum = 0;
    let applicableCount = 0;
    let notApplicableCount = 0;
    let unknownEvidenceCount = 0;
    const breakdown = {};

    const altAppMap = applicabilityMatrix?.[alt.name] || {};
    const isHeuristic = alt.evidenceStatus === 'estimated_heuristic';

    for (const c of normalizedCriteria) {
      const appEntry = altAppMap[c.key] || {
        state: APPLICABILITY_STATE.APPLICABLE,
        reason: `Applicable to ${alt.name}.`,
      };

      const rawCandidate = alt.scores?.[c.key];
      const hasNumericScore =
        rawCandidate !== null &&
        rawCandidate !== undefined &&
        !Number.isNaN(Number(rawCandidate));

      // Exclude NOT_APPLICABLE or genuinely missing (null/undefined) criterion from denominator — never zero it out
      if (appEntry.state === APPLICABILITY_STATE.NOT_APPLICABLE || !hasNumericScore) {
        if (appEntry.state === APPLICABILITY_STATE.NOT_APPLICABLE) notApplicableCount += 1;
        else unknownEvidenceCount += 1;

        breakdown[c.key] = {
          criterionKey: c.key,
          criterionLabel: c.label,
          rawScore: null,
          relativeScore: null,
          weight: c.weight,
          normalizedWeight: Math.round(c.normalizedWeight * 10000) / 10000,
          weightPercent: c.weightPercent,
          weightedContribution: 0,
          applicabilityState: appEntry.state === APPLICABILITY_STATE.NOT_APPLICABLE ? APPLICABILITY_STATE.NOT_APPLICABLE : APPLICABILITY_STATE.UNKNOWN,
          applicabilityReason: appEntry.reason,
        };
        continue;
      }

      applicableCount += 1;
      const rawScore = Math.max(0, Math.min(100, Number(rawCandidate)));
      const { min, max } = ranges[c.key];
      const relativeScore = max === min ? 100 : Math.round(((rawScore - min) / (max - min)) * 100);

      applicableNormalizedWeight += c.normalizedWeight;
      weightedSum += rawScore * c.normalizedWeight;
      relativeSum += relativeScore * c.normalizedWeight;

      if (appEntry.state === APPLICABILITY_STATE.APPLICABLE && !isHeuristic) {
        groundedEvidenceWeight += c.normalizedWeight;
      } else if (appEntry.state === APPLICABILITY_STATE.UNKNOWN) {
        unknownEvidenceCount += 1;
      } else if (!isHeuristic) {
        groundedEvidenceWeight += c.normalizedWeight;
      }

      breakdown[c.key] = {
        criterionKey: c.key,
        criterionLabel: c.label,
        rawScore,
        relativeScore,
        weight: c.weight,
        normalizedWeight: Math.round(c.normalizedWeight * 10000) / 10000,
        weightPercent: c.weightPercent,
        weightedContribution: Math.round(rawScore * c.normalizedWeight * 100) / 100,
        applicabilityState: appEntry.state,
        applicabilityReason: appEntry.reason,
      };
    }

    const denom = applicableNormalizedWeight > 0 ? applicableNormalizedWeight : 1;
    const preferenceScore = applicableCount > 0 ? Math.round((weightedSum / denom) * 10) / 10 : 0;
    const relativeNormalizedTotal = applicableCount > 0 ? Math.round((relativeSum / denom) * 10) / 10 : 0;

    // Re-scale individual breakdown contributions cleanly if any criterion was N/A for this option
    if (applicableNormalizedWeight > 0 && applicableNormalizedWeight < 0.999) {
      for (const entry of Object.values(breakdown)) {
        if (entry.rawScore !== null) {
          entry.weightedContribution = Math.round((entry.rawScore * (entry.normalizedWeight / denom)) * 100) / 100;
        }
      }
    }

    const evidenceCoveragePercent =
      normalizedCriteria.length > 0 && applicableCount > 0
        ? Math.round((groundedEvidenceWeight / denom) * 100)
        : 0;

    const evidenceConfidencePercent = computeEvidenceConfidence({
      alt,
      evidenceCoveragePercent,
    });

    const constraintResult = constraintResultsByAlt?.[alt.name] || {
      status: 'satisfied',
      hasViolation: false,
      violations: [],
      satisfied: [],
      unknown: [],
    };

    const calculationSummary = `${preferenceScore}/100 weighted across ${applicableCount}/${normalizedCriteria.length} applicable criteria` +
      (notApplicableCount > 0 ? ` (${notApplicableCount} N/A excluded without penalty)` : '') +
      (constraintResult.hasViolation ? ` · ⚠ Violates ${constraintResult.violations.length} hard constraint(s)` : '');

    return {
      ...alt,
      weightedScore: preferenceScore,
      preferenceScore,
      relativeScore: relativeNormalizedTotal,
      evidenceCoveragePercent,
      evidenceConfidencePercent,
      applicableCriteriaCount: applicableCount,
      notApplicableCriteriaCount: notApplicableCount,
      unknownCriteriaCount: unknownEvidenceCount,
      constraintStatus: constraintResult.status,
      hasHardConstraintViolation: Boolean(constraintResult.hasViolation),
      violatedHardConstraints: constraintResult.violations || [],
      satisfiedHardConstraints: constraintResult.satisfied || [],
      unknownHardConstraints: constraintResult.unknown || [],
      calculationSummary,
      breakdown,
    };
  });

  // Compliant alternatives outrank hard-constraint violators unless none comply
  const anyCompliant = scoredAlternatives.some((a) => !a.hasHardConstraintViolation);
  const ranked = [...scoredAlternatives]
    .sort((a, b) => {
      if (anyCompliant && a.hasHardConstraintViolation !== b.hasHardConstraintViolation) {
        return a.hasHardConstraintViolation ? 1 : -1;
      }
      if (b.weightedScore !== a.weightedScore) return b.weightedScore - a.weightedScore;
      return (b.userRating || 0) - (a.userRating || 0);
    })
    .map((alt, idx) => ({
      ...alt,
      rank: idx + 1,
    }));

  return {
    criteria: normalizedCriteria,
    rankedAlternatives: ranked,
    scoringMeta: {
      totalRawWeight: Math.round(totalWeight * 10) / 10,
      normalizationMethod:
        'Normalized Applicable-Criterion Weighted Sum (Separate Preference Score, Evidence Coverage %, and Evidence Confidence %)',
      ranges,
      anyHardConstraintViolations: scoredAlternatives.some((a) => a.hasHardConstraintViolation),
    },
  };
}

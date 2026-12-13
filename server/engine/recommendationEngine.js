/**
 * Stage 6: Recommendation Engine & Final Decision Report Builder (Steps 9, 10, 13)
 * Generates evidence-grounded recommendations, situational awards (Overall, Budget, Performance, Priority Fit),
 * real-world benefits, and honest limitations rather than relying on scores alone.
 */

import { buildPerOptionExplanation } from './clarificationEngine.js';

function pickBestByKeys(alternatives, keys = [], fallbackRankOne = null) {
  let best = null;
  let bestVal = -1;
  for (const alt of alternatives) {
    let sum = 0;
    let count = 0;
    for (const k of keys) {
      const val = alt.breakdown?.[k]?.rawScore ?? alt.scores?.[k];
      if (typeof val === 'number') {
        sum += val;
        count += 1;
      }
    }
    if (count > 0) {
      const avg = sum / count;
      if (avg > bestVal) {
        bestVal = avg;
        best = { name: alt.name, score: Math.round(avg), priceEstimate: alt.priceEstimate };
      }
    }
  }
  return best || (fallbackRankOne ? { name: fallbackRankOne.name, score: fallbackRankOne.weightedScore, priceEstimate: fallbackRankOne.priceEstimate } : null);
}

export function generateRecommendation({
  rankedAlternatives,
  criteria,
  intentResult,
  intentAnalysis = null,
  entities,
  profileFitMap = {},
  clarificationAnswers = {},
  constraintProfile = null,
  statedAssumptions = [],
}) {
  const winner = rankedAlternatives[0];
  const runnerUp = rankedAlternatives[1] || null;
  const margin = runnerUp ? Math.round((winner.weightedScore - runnerUp.weightedScore) * 10) / 10 : winner.weightedScore;

  const sortedDriverCriteria = [...criteria].sort((a, b) => {
    const contribA = winner.breakdown[a.key]?.weightedContribution || 0;
    const contribB = winner.breakdown[b.key]?.weightedContribution || 0;
    return contribB - contribA;
  });

  const topDrivers = sortedDriverCriteria.slice(0, 3).map((c) => ({
    criterion: c.label,
    score: winner.breakdown[c.key]?.rawScore ?? null,
    weightPercent: c.weightPercent,
    contribution: winner.breakdown[c.key]?.weightedContribution ?? 0,
  }));

  const runnerUpAdvantages = [];
  if (runnerUp) {
    for (const c of criteria) {
      const wScore = winner.breakdown[c.key]?.rawScore;
      const rScore = runnerUp.breakdown[c.key]?.rawScore;
      if (typeof wScore === 'number' && typeof rScore === 'number' && rScore > wScore) {
        runnerUpAdvantages.push({
          criterion: c.label,
          gap: rScore - wScore,
          runnerUpScore: rScore,
          winnerScore: wScore,
        });
      }
    }
    runnerUpAdvantages.sort((a, b) => b.gap - a.gap);
  }

  // Separate Evidence Confidence from Preference Score (Rule 5)
  const avgEvidenceConfidence = Math.round(
    rankedAlternatives.reduce((acc, a) => acc + (a.evidenceConfidencePercent ?? Math.round((a.confidence || 0.7) * 100)), 0) /
      (rankedAlternatives.length || 1)
  );
  const avgCoverage = Math.round(
    rankedAlternatives.reduce((acc, a) => acc + (a.evidenceCoveragePercent ?? 0), 0) /
      (rankedAlternatives.length || 1)
  );
  const recommendationConfidence = avgEvidenceConfidence;

  const uncertaintyNotice =
    avgCoverage < 50
      ? `Low verified evidence coverage (${avgCoverage}%). Treat rankings as preliminary until official specs or live sources are attached.`
      : avgEvidenceConfidence < 70
      ? `Moderate evidence confidence (${avgEvidenceConfidence}%). Some secondary specs rely on derived/heuristic estimates.`
      : null;

  const closenessLabel =
    margin >= 6 ? 'Clear Leader' : margin >= 2.5 ? 'Moderate Advantage' : 'Close Decision (Depends on Personal Fit)';

  const budgetClause = entities?.budget
    ? ` while respecting your ${entities.budget.raw} budget`
    : '';

  const objectiveLabel = intentAnalysis?.intendedUseCase || intentResult.domainLabel;
  const winnerFitReasons = profileFitMap[winner.name]?.fitReasons || winner.profileFitReasons || [];
  const answerSummary = Object.values(clarificationAnswers || {}).filter(Boolean).join(', ');
  const violators = rankedAlternatives.filter((a) => a.hasHardConstraintViolation);
  const constraintNote =
    violators.length > 0
      ? ` Mandatory constraint alert: ${violators
          .map((v) => `${v.name} violated "${v.violatedHardConstraints?.[0]?.label}"`)
          .join('; ')}.`
      : '';

  const headline = winner.hasHardConstraintViolation
    ? `${winner.name} ranks #1 (${winner.weightedScore}/100) — Review Constraint Violation`
    : `${winner.name} is the best fit for ${objectiveLabel} (${winner.weightedScore}/100)`;

  const realWorldBenefit =
    winner.analysis?.benefits?.[0] ||
    winner.analysis?.suitability ||
    `Delivers reliable everyday value for ${objectiveLabel}.`;

  const rationale = runnerUp
    ? `${
        winnerFitReasons.length > 0
          ? `Tailored to your profile${answerSummary ? ` (${answerSummary})` : ''}, `
          : `For your goal (${objectiveLabel})${budgetClause}, `
      }${winner.name} leads with a ${winner.weightedScore}/100 preference score (vs ${runnerUp.name} at ${runnerUp.weightedScore}/100, +${margin} pts). ${
        winnerFitReasons.length > 0
          ? `In practice, ${winnerFitReasons[0]}.`
          : `It gains the edge on ${topDrivers[0]?.criterion} (${topDrivers[0]?.score ?? 'N/A'}/100) and ${topDrivers[1]?.criterion} (${topDrivers[1]?.score ?? 'N/A'}/100).`
      } Real-world impact: ${realWorldBenefit}${constraintNote}`
    : `${winner.name} achieves a preference score of ${winner.weightedScore}/100 across ${criteria.length} criteria. Real-world impact: ${realWorldBenefit}${constraintNote}`;

  const optionExplanations = rankedAlternatives.map((alt) =>
    buildPerOptionExplanation({
      alternative: alt,
      allAlternatives: rankedAlternatives,
      criteria,
      intentResult,
      fitInfo: profileFitMap[alt.name] || {
        fitScoreDelta: alt.profileFitDelta || 0,
        fitReasons: alt.profileFitReasons || [],
      },
    })
  );

  const runnerUpExplanation = optionExplanations[1];
  const runnerUpNote =
    runnerUp && runnerUpExplanation
      ? `When ${runnerUp.name} is best instead: ${runnerUpExplanation.whyBest}`
      : '';

  // Situational Award Picks for Final Decision Report (Step 13)
  const bestBudget = pickBestByKeys(rankedAlternatives, ['value', 'cost', 'financial', 'fees', 'mileage', 'returns'], winner);
  const bestPerformance = pickBestByKeys(
    rankedAlternatives,
    [
      'performance', 'capability', 'gpu', 'camera', 'low_light', 'stabilization', 'portrait_zoom',
      'video_recording', 'efficacy', 'placements', 'growth', 'acid', 'scaling', 'write_throughput',
      'time_series_handling', 'querying', 'query_patterns', 'quality', 'experience', 'fit_use_case', 'ergonomics',
    ],
    winner
  );
  const bestPriorityPick = [...rankedAlternatives].sort(
    (a, b) => (b.profileFitDelta || 0) - (a.profileFitDelta || 0) || b.weightedScore - a.weightedScore
  )[0];

  // Aggregate evidence & limitations transparency
  const verifiedOptions = rankedAlternatives.filter(
    (a) => a.evidenceStatus === 'verified_kb' || a.evidenceStatus === 'live_evidence'
  ).length;
  const estimatedOptions = rankedAlternatives.length - verifiedOptions;
  const allCitations = [];
  const seenUrls = new Set();
  for (const alt of rankedAlternatives) {
    for (const c of alt.citations || []) {
      if (c.url && !seenUrls.has(c.url)) {
        seenUrls.add(c.url);
        allCitations.push({ ...c, optionName: alt.name });
      }
    }
    if (alt.wikiReference?.url && !seenUrls.has(alt.wikiReference.url)) {
      seenUrls.add(alt.wikiReference.url);
      allCitations.push({
        title: alt.wikiReference.title,
        url: alt.wikiReference.url,
        sourceType: 'Wikipedia',
        optionName: alt.name,
        supportsClaim: `Background summary for ${alt.name}`,
      });
    }
  }

  return {
    recommendedOption: winner.name,
    recommendedScore: winner.weightedScore,
    runnerUpOption: runnerUp ? runnerUp.name : null,
    runnerUpScore: runnerUp ? runnerUp.weightedScore : null,
    scoreMargin: margin,
    closenessLabel,
    confidencePercent: recommendationConfidence,
    evidenceConfidencePercent: avgEvidenceConfidence,
    evidenceCoveragePercent: avgCoverage,
    uncertaintyNotice,
    constraintViolationsCount: violators.length,
    headline,
    rationale,
    runnerUpNote,
    realWorldBenefit,
    awards: {
      bestOverall: { name: winner.name, score: winner.weightedScore, reason: winner.analysis?.suitability || headline },
      bestBudget: bestBudget
        ? { name: bestBudget.name, score: bestBudget.score, detail: bestBudget.priceEstimate || 'Top value ratio' }
        : null,
      bestPerformance: bestPerformance
        ? { name: bestPerformance.name, score: bestPerformance.score, detail: 'Highest core capability score' }
        : null,
      bestForUserPriorities: bestPriorityPick
        ? {
            name: bestPriorityPick.name,
            score: bestPriorityPick.weightedScore,
            reason:
              bestPriorityPick.profileFitReasons?.[0] ||
              bestPriorityPick.analysis?.suitability ||
              'Best aligned with stated weights',
          }
        : null,
    },
    evidenceSummary: {
      verifiedOptions,
      estimatedOptions,
      totalCitations: allCitations.length,
      citations: allCitations,
      statedAssumptions,
    },
    optionExplanations,
    topDrivers,
    runnerUpAdvantages: runnerUpAdvantages.slice(0, 3),
    personaMatches: rankedAlternatives.map((alt) => ({
      name: alt.name,
      rank: alt.rank,
      weightedScore: alt.weightedScore,
      bestFor: alt.bestFor,
    })),
  };
}

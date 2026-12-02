/**
 * Stage 6: Recommendation Engine (matches Nexora AI Block Diagram)
 * Generates personalized recommendation, confidence score, runner-up trade-off,
 * and clear "Why Each Option Is Best" explanations tailored to user background & follow-up answers.
 */

import { buildPerOptionExplanation } from './clarificationEngine.js';

export function generateRecommendation({
  rankedAlternatives,
  criteria,
  intentResult,
  entities,
  profileFitMap = {},
  clarificationAnswers = {},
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
    score: winner.breakdown[c.key]?.rawScore ?? 0,
    weightPercent: c.weightPercent,
    contribution: winner.breakdown[c.key]?.weightedContribution ?? 0,
  }));

  const runnerUpAdvantages = [];
  if (runnerUp) {
    for (const c of criteria) {
      const wScore = winner.breakdown[c.key]?.rawScore ?? 0;
      const rScore = runnerUp.breakdown[c.key]?.rawScore ?? 0;
      if (rScore > wScore) {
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

  const avgDataConfidence =
    rankedAlternatives.reduce((acc, a) => acc + (a.confidence || 0.75), 0) /
    (rankedAlternatives.length || 1);
  const marginFactor = Math.min(0.18, margin * 0.02);
  const recommendationConfidence = Math.round(Math.min(0.97, avgDataConfidence * 0.85 + marginFactor) * 100);

  const closenessLabel =
    margin >= 6 ? 'Clear Leader' : margin >= 2.5 ? 'Moderate Advantage' : 'Close Decision (Depends on Personal Fit)';

  const budgetClause = entities?.budget
    ? ` while factoring in your ${entities.budget.raw} budget constraint`
    : '';

  const winnerFitReasons = profileFitMap[winner.name]?.fitReasons || winner.profileFitReasons || [];
  const answerSummary = Object.values(clarificationAnswers || {}).filter(Boolean).join(', ');

  const headline = `${winner.name} is the best fit for you (${winner.weightedScore}/100)`;

  const rationale = runnerUp
    ? `${
        winnerFitReasons.length > 0
          ? `Tailored to your profile${answerSummary ? ` (${answerSummary})` : ''}, `
          : `Based on your ${intentResult.intentLabel.toLowerCase()} priorities in ${intentResult.domainLabel}${budgetClause}, `
      }${winner.name} ranks #1 with a personalized score of ${winner.weightedScore}/100 — ahead of ${runnerUp.name} (${runnerUp.weightedScore}/100) by ${margin} points.${
        winnerFitReasons.length > 0
          ? ` Key reason: ${winnerFitReasons[0]}.`
          : ` Its edge comes from ${topDrivers[0]?.criterion} (${topDrivers[0]?.score}/100) and ${topDrivers[1]?.criterion} (${topDrivers[1]?.score}/100).`
      }`
    : `${winner.name} achieves a weighted score of ${winner.weightedScore}/100 across ${criteria.length} criteria.`;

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

  return {
    recommendedOption: winner.name,
    recommendedScore: winner.weightedScore,
    runnerUpOption: runnerUp ? runnerUp.name : null,
    runnerUpScore: runnerUp ? runnerUp.weightedScore : null,
    scoreMargin: margin,
    closenessLabel,
    confidencePercent: recommendationConfidence,
    headline,
    rationale,
    runnerUpNote,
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

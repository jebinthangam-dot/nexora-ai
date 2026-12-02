/**
 * Stage 5: Weighted Scoring Module (matches Nexora AI Block Diagram)
 * - Weight Assignment (normalizes weights so sum = 1.0)
 * - Score Normalization (preserves raw 0-100 score + computes min-max relative normalized score)
 * - Alternative Ranking (weighted sum & rank ordering)
 */

export function computeWeightedScoring({ analyzedAlternatives, criteria }) {
  const safeCriteria = criteria.map((c) => ({
    ...c,
    weight: Math.max(0.1, Number(c.weight) || 5),
  }));

  const totalWeight = safeCriteria.reduce((sum, c) => sum + c.weight, 0) || 1;

  // Weight assignment (normalized weights summing to 1)
  const normalizedCriteria = safeCriteria.map((c) => ({
    ...c,
    normalizedWeight: c.weight / totalWeight,
    weightPercent: Math.round((c.weight / totalWeight) * 1000) / 10,
  }));

  // Compute min and max per criterion across alternatives for relative normalization visibility
  const ranges = {};
  for (const c of normalizedCriteria) {
    const values = analyzedAlternatives.map((alt) => Number(alt.scores?.[c.key] ?? 0));
    ranges[c.key] = {
      min: Math.min(...values),
      max: Math.max(...values),
    };
  }

  const scoredAlternatives = analyzedAlternatives.map((alt) => {
    let weightedTotal = 0;
    let relativeNormalizedTotal = 0;
    const breakdown = {};

    for (const c of normalizedCriteria) {
      const rawScore = Math.max(0, Math.min(100, Number(alt.scores?.[c.key] ?? 0)));
      const { min, max } = ranges[c.key];
      // Min-max scaled 0-100 (or 100 if all equal) for relative spread inspection
      const relativeScore = max === min ? 100 : Math.round(((rawScore - min) / (max - min)) * 100);
      const contribution = rawScore * c.normalizedWeight;

      weightedTotal += contribution;
      relativeNormalizedTotal += relativeScore * c.normalizedWeight;

      breakdown[c.key] = {
        criterionKey: c.key,
        criterionLabel: c.label,
        rawScore,
        relativeScore,
        weight: c.weight,
        normalizedWeight: Math.round(c.normalizedWeight * 10000) / 10000,
        weightPercent: c.weightPercent,
        weightedContribution: Math.round(contribution * 100) / 100,
      };
    }

    return {
      ...alt,
      weightedScore: Math.round(weightedTotal * 10) / 10,
      relativeScore: Math.round(relativeNormalizedTotal * 10) / 10,
      breakdown,
    };
  });

  // Sort descending by weightedScore (tie-breaker: userRating)
  const ranked = [...scoredAlternatives]
    .sort((a, b) => {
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
      normalizationMethod: 'Weighted Sum on 0–100 Criterion Scale + Relative Min-Max Spread',
      ranges,
    },
  };
}

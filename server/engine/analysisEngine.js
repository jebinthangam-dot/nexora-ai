/**
 * Stage 4b: AI Analysis Engine (matches Nexora AI Block Diagram)
 * - Pros & Cons Analysis
 * - Risk Identification
 * - Benefit Evaluation
 */

export function analyzeAlternatives({ researchedAlternatives, criteria, entities }) {
  const analyzed = researchedAlternatives.map((alt) => {
    const criterionEntries = criteria.map((c) => ({
      key: c.key,
      label: c.label,
      score: Number(alt.scores?.[c.key] ?? 70),
      weight: c.weight,
    }));

    const strengths = criterionEntries
      .filter((e) => e.score >= 85)
      .sort((a, b) => b.score - a.score);

    const weaknesses = criterionEntries
      .filter((e) => e.score < 76)
      .sort((a, b) => a.score - b.score);

    // Ensure pros, cons, risks, benefits are always well-populated and reflect user constraints
    const pros = [...(alt.pros || [])];
    if (pros.length === 0 && strengths.length > 0) {
      pros.push(...strengths.map((s) => `High performance in ${s.label} (${s.score}/100)`));
    }

    const cons = [...(alt.cons || [])];
    if (cons.length === 0 && weaknesses.length > 0) {
      cons.push(...weaknesses.map((w) => `Moderate rating in ${w.label} (${w.score}/100)`));
    }

    const risks = [...(alt.risks || [])];
    if (entities.constraints?.length) {
      for (const constraint of entities.constraints) {
        const textBlob = `${alt.summary || ''} ${cons.join(' ')}`.toLowerCase();
        if (textBlob.includes(constraint.toLowerCase())) {
          risks.unshift(`Potential conflict with stated constraint: "avoid ${constraint}"`);
        }
      }
    }
    if (risks.length === 0) {
      risks.push('Standard market/adoption trade-offs should be validated for your exact workflow');
    }

    const benefits = [...(alt.benefits || [])];
    if (benefits.length === 0) {
      benefits.push(`Balanced capability profile anchored by ${strengths[0]?.label || criteria[0]?.label}`);
    }

    // Aggregate risk level heuristic
    const riskPenaltyCount = risks.length + weaknesses.length;
    const riskLevel = riskPenaltyCount >= 5 ? 'Moderate-High' : riskPenaltyCount >= 3 ? 'Moderate' : 'Low';

    return {
      ...alt,
      analysis: {
        pros,
        cons,
        risks,
        benefits,
        riskLevel,
        topStrengths: strengths.slice(0, 3).map((s) => s.label),
        watchAreas: weaknesses.slice(0, 2).map((w) => w.label),
      },
    };
  });

  // Compute criterion-level comparative highlights (winner per criterion)
  const criterionWinners = {};
  for (const c of criteria) {
    let bestScore = -1;
    let leaders = [];
    for (const alt of analyzed) {
      const s = Number(alt.scores?.[c.key] ?? 0);
      if (s > bestScore) {
        bestScore = s;
        leaders = [alt.name];
      } else if (s === bestScore) {
        leaders.push(alt.name);
      }
    }
    criterionWinners[c.key] = { leaders, topScore: bestScore };
  }

  return {
    alternatives: analyzed,
    criterionWinners,
  };
}

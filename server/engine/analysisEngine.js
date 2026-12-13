/**
 * Stage 4b: AI Analysis Engine (Steps 9 & 10)
 * - Pros, Cons, Risks & Benefits Analysis
 * - Real-World Daily-Use Decision Guidance per Category
 * - Option-Level Suitability, Limitations, Long-Term Value & Better-Choice Situations
 */

function buildRealWorldGuidance(alt, intentResult, scores, specs, entities, criteria = [], intentAnalysis = null) {
  const domain = intentResult?.domain || 'general';
  const subDomain = intentResult?.subDomain || null;
  const s = (k) => Number(scores[k] ?? 75);
  const priceStr = alt.priceEstimate || 'Unavailable';
  const specText = (k) => specs?.[k] || null;
  const sorted = [...criteria].sort((a, b) => (scores[b.key] ?? 0) - (scores[a.key] ?? 0));
  const topCrit = sorted[0];
  const lowCrit = sorted[sorted.length - 1];
  const useCaseHint = intentAnalysis?.intendedUseCase || entities?.useCasePhrases?.[0] || '';
  const objTag = useCaseHint ? ` for ${useCaseHint}` : '';

  if (subDomain === 'database' && scores.write_throughput !== undefined) {
    return [
      {
        aspect: 'High-Write Telemetry Ingestion & Time-Series Fit',
        detail: `Write Throughput ${s('write_throughput')}/100, Ingestion Architecture ${s('ingestion_architecture')}/100, Time-Series Handling ${s('time_series_handling')}/100${objTag}.`,
      },
      {
        aspect: 'Query Patterns, Storage Compression & Replication',
        detail: `Query Patterns ${s('query_patterns')}/100, Storage Efficiency ${s('storage_efficiency')}/100, Replication ${s('replication')}/100 — impacts cluster cost (${s('cost')}/100).`,
      },
    ];
  }

  if (domain === 'smartphone' && scores.low_light !== undefined) {
    return [
      {
        aspect: 'Daylight, Low-Light & Portrait Photography',
        detail: `Main Camera ${s('camera')}/100, Low-Light ${s('low_light')}/100, Portrait/Zoom ${s('portrait_zoom')}/100${specText('Camera') ? ` (${specText('Camera')})` : ''} — evaluates actual shutter clarity and dynamic range${objTag}.`,
      },
      {
        aspect: 'Stabilization, Video & Selfie Consistency',
        detail: `Stabilization (OIS/EIS) ${s('stabilization')}/100, Video Recording ${s('video_recording')}/100, Front Camera ${s('front_camera')}/100.`,
      },
    ];
  }

  if ((domain === 'education' || domain === 'career') && scores.eligibility !== undefined) {
    return [
      {
        aspect: 'Eligibility & Curriculum Alignment',
        detail: `Eligibility Fit ${s('eligibility')}/100 & Curriculum ${s('curriculum')}/100${objTag} — determines prerequisite friction and skill transfer.`,
      },
      {
        aspect: 'Entrance Exams, Placements & 5-Year ROI',
        detail: `Placements ${s('placements')}/100, Fees/ROI ${s('financial')}/100, Entrance Prep ${s('entrance_exams')}/100, Long-Term Runway ${s('alignment')}/100.`,
      },
    ];
  }

  if (subDomain === 'database') {
    return [
      {
        aspect: 'Data Consistency & Transactions',
        detail: `${topCrit?.key === 'acid' || s('acid') >= 85 ? 'Strong ACID transactional safety' : 'Tuned for flexible document/event writes'} (ACID ${s('acid')}/100, Querying ${s('querying')}/100)${useCaseHint ? ` for ${useCaseHint}` : ''}.`,
      },
      {
        aspect: 'Scaling & Operational Cost',
        detail: `Write Scaling ${s('scaling')}/100, Schema Flexibility ${s('schema')}/100, and Ops Cost ${s('cost')}/100 — balance cluster tuning against developer velocity (${s('dx')}/100).`,
      },
    ];
  }

  if (subDomain === 'framework') {
    return [
      {
        aspect: 'Developer Velocity & Ecosystem',
        detail: `DX ${s('dx')}/100 & Library Ecosystem ${s('ecosystem')}/100 — determines daily feature velocity${useCaseHint ? ` on ${useCaseHint}` : ''}.`,
      },
      {
        aspect: 'Runtime Footprint & Hiring Longevity',
        detail: `Runtime Speed ${s('performance')}/100, Architecture Fit ${s('capability')}/100, Hiring/Support ${s('demand')}/100.`,
      },
    ];
  }

  if (domain === 'smartphone') {
    const has5g = /5g|jio|airtel/i.test(JSON.stringify(specs || {}));
    return [
      {
        aspect: 'Real Camera Performance',
        detail: `${s('camera') >= 90 ? 'Flagship-grade' : s('camera') >= 80 ? 'Reliable everyday' : 'Basic'} photo/video output (${s('camera')}/100)${specText('Camera') ? ` — ${specText('Camera')}` : ''}.`,
      },
      {
        aspect: 'Battery Endurance & Charging',
        detail: `${s('battery') >= 88 ? 'Full-day heavy endurance with rapid recharge' : 'Solid single-day backup, slower top-ups'} (${s('battery')}/100)${specText('Battery') ? ` — ${specText('Battery')}` : ''}.`,
      },
      {
        aspect: 'Gaming & Multitasking',
        detail: `${s('performance') >= 90 ? 'Sustains demanding 3D gaming and heavy multitasking smoothly' : 'Handles daily apps comfortably with moderate gaming headroom'} (${s('performance')}/100)${specText('Processor') ? ` (${specText('Processor')})` : ''}.`,
      },
      {
        aspect: 'Software Support & 5G Relevance',
        detail: `${specText('Software') || `Software longevity ${s('software_updates')}/100`}. ${has5g ? 'Includes 5G band support — meaningful for high-speed mobile data & multi-year ownership.' : 'Verify carrier 5G bands before buying if long-term 5G speed matters.'}`,
      },
      {
        aspect: 'Value for Money',
        detail: `Priced at ${priceStr} (Value score ${s('value')}/100)${entities?.budget ? ` vs your ${entities.budget.raw} budget` : ''}.`,
      },
    ];
  }

  if (domain === 'vehicle' || domain === 'transportation') {
    const isEv = /\b(ev|electric|nexon\.ev|windsor|ather|chetak)\b/i.test(`${alt.name} ${alt.category}`);
    return [
      {
        aspect: 'Running Costs & Real Mileage',
        detail: `${isEv ? 'Low per-km electricity cost (~₹1–₹1.5/km with home charging)' : 'Fuel expense depends on traffic/highway mix'} — Efficiency ${s('efficiency')}/100${specText('Range') || specText('Mileage') ? ` (${specText('Range') || specText('Mileage')})` : ''}.`,
      },
      {
        aspect: 'Maintenance Expense',
        detail: `${isEv ? 'Fewer moving wear items, but check battery warranty & HV service reach' : 'Predictable routine servicing & wide parts availability'} — Maintenance/Cost ${s('cost')}/100.`,
      },
      {
        aspect: 'Daily Travel vs Highway Suitability',
        detail: `${isEv ? 'Best for predictable daily city commutes with home charging; highway trips require charger planning.' : 'Refuels in minutes anywhere, making spontaneous intercity travel effortless.'}`,
      },
      {
        aspect: 'Safety & Comfort',
        detail: `Safety rated ${s('safety')}/100 and Comfort/Practicality ${s('practicality')}/100${specText('Safety') ? ` — ${specText('Safety')}` : ''}.`,
      },
    ];
  }

  if (domain === 'laptop') {
    return [
      {
        aspect: 'Daily Compute & Multitasking',
        detail: `Processor ${s('performance')}/100 & RAM ${s('ram')}/100${specText('Processor') ? ` (${specText('Processor')})` : ''} — governs builds, browser tabs, and IDE smoothness.`,
      },
      {
        aspect: 'Unplugged Portability',
        detail: `Battery ${s('battery')}/100 and Build ${s('portability')}/100${specText('Battery') ? ` (${specText('Battery')})` : ''} for campus, commute, or remote work.`,
      },
      {
        aspect: 'Graphics & Storage Value',
        detail: `GPU ${s('gpu')}/100, Storage ${s('storage')}/100 at ${priceStr}.`,
      },
    ];
  }

  if (domain === 'education' || domain === 'career') {
    return [
      {
        aspect: 'Real Career & Placement Outcomes',
        detail: `Career/Placement strength ${s('placements') || s('growth')}/100; best suited for ${alt.bestFor || 'aligned roles'}.`,
      },
      {
        aspect: 'Financial Payback & Opportunity Cost',
        detail: `Estimated cost/comp: ${priceStr} (Financial score ${s('financial')}/100). Factor tuition/living costs or foregone salary.`,
      },
      {
        aspect: 'Daily Lifestyle & Skill Fit',
        detail: `Demand ${s('demand') || s('growth')}/100 and Work-Life/Alignment ${s('lifestyle') || s('alignment')}/100.`,
      },
    ];
  }

  const topSpecPairs = Object.entries(specs || {})
    .filter(([k]) => k !== 'Category' && k !== 'Evidence Mode')
    .slice(0, 3)
    .map(([k, v]) => `${k}: ${v}`)
    .join(' · ');

  return [
    {
      aspect: useCaseHint ? `Performance for "${useCaseHint}"` : `Strongest Dimension (${topCrit?.label || 'Capability'})`,
      detail: `${topCrit ? `${topCrit.label} leads at ${s(topCrit.key)}/100.` : ''} ${alt.summary || `${alt.name} evaluated on practical daily execution.`}`,
    },
    {
      aspect: 'Key Trade-Off & Real-World Fit',
      detail: `${lowCrit ? `Watch area: ${lowCrit.label} (${s(lowCrit.key)}/100). ` : ''}${topSpecPairs ? `Specs: ${topSpecPairs}. ` : ''}Price/Cost: ${priceStr}.${alt.bestFor ? ` Best for ${alt.bestFor}.` : ''}`,
    },
  ];
}

export function analyzeAlternatives({
  researchedAlternatives,
  criteria,
  entities,
  intentResult = { domain: 'general', domainLabel: 'General Decision' },
  intentAnalysis = null,
  constraintResultsByAlt = {},
  userProfileText = '',
}) {
  const analyzed = researchedAlternatives.map((alt) => {
    const criterionEntries = criteria.map((c) => ({
      key: c.key,
      label: c.label,
      score: Number(alt.scores?.[c.key] ?? 70),
      weight: c.weight,
    }));

    const strengths = criterionEntries
      .filter((e) => e.score >= 82)
      .sort((a, b) => b.score - a.score);

    const weaknesses = criterionEntries
      .filter((e) => e.score < 76)
      .sort((a, b) => a.score - b.score);

    const dedupeList = (list) => {
      const seen = new Set();
      return list.filter((item) => {
        const norm = String(item || '').trim().toLowerCase();
        if (!norm || seen.has(norm)) return false;
        seen.add(norm);
        return true;
      });
    };

    const objectivePhrase = intentAnalysis?.intendedUseCase || intentResult.domainLabel;
    const pros = dedupeList(alt.pros || []);
    if (pros.length === 0 && strengths.length > 0) {
      pros.push(
        ...strengths
          .slice(0, 3)
          .map((s) => `Strong ${s.label} (${s.score}/100) directly supports ${objectivePhrase}`)
      );
    }

    const constraintRes = constraintResultsByAlt?.[alt.name] || null;
    const cons = dedupeList([
      ...(constraintRes?.violations?.map((v) => `Constraint Violation: ${v.reason}`) || []),
      ...(alt.cons || []),
    ]);
    if (cons.length === 0 && weaknesses.length > 0) {
      cons.push(...weaknesses.map((w) => `Trade-off in ${w.label} (${w.score}/100) relative to top peers`));
    }

    const risks = dedupeList(alt.risks || []);
    if (entities.constraints?.length) {
      for (const constraint of entities.constraints) {
        const textBlob = `${alt.summary || ''} ${cons.join(' ')}`.toLowerCase();
        if (textBlob.includes(constraint.toLowerCase())) {
          risks.unshift(`Conflicts with stated restriction: "avoid ${constraint}"`);
        }
      }
    }
    if (alt.evidenceStatus === 'estimated_heuristic') {
      risks.push('Evidence note: primary scoring relies on heuristic estimates because live specs were unavailable.');
    }
    if (risks.length === 0) {
      risks.push('Confirm variant-specific terms, pricing, and regional support before final commitment.');
    }

    const benefits = dedupeList(alt.benefits || []);
    if (benefits.length === 0) {
      benefits.push(
        `Delivers practical value for ${objectivePhrase} through ${strengths[0]?.label || criteria[0]?.label || 'balanced capability'}`
      );
    }

    const riskPenaltyCount = risks.length + weaknesses.length + (constraintRes?.violations?.length || 0);
    const riskLevel = riskPenaltyCount >= 5 ? 'Moderate-High' : riskPenaltyCount >= 3 ? 'Moderate' : 'Low';

    const limitations = dedupeList([
      ...(constraintRes?.violations?.map((v) => v.reason) || []),
      ...cons.slice(0, 2),
      ...(alt.missingInformation || []).slice(0, 1),
    ]);

    const budgetOver =
      entities?.budget && alt.priceNumeric && alt.priceNumeric > entities.budget.amount;
    const suitability = constraintRes?.hasViolation
      ? `Violates mandatory constraint (${constraintRes.violations[0]?.label}) — review feasibility carefully despite ${strengths[0]?.label || 'core strengths'}.`
      : budgetOver
      ? `Partial fit — exceeds your ${entities.budget.raw} budget, though strong on ${strengths[0]?.label || 'core capability'}.`
      : userProfileText
      ? `Aligned with ${objectivePhrase}; strongest in ${strengths.slice(0, 2).map((s) => s.label).join(' & ') || 'balanced metrics'}.`
      : `Well-suited for ${alt.bestFor || objectivePhrase}.`;

    const longTermValue =
      alt.scores?.resale >= 82 || alt.scores?.software_updates >= 85 || alt.scores?.growth >= 85 || alt.scores?.reliability >= 85 || alt.scores?.alignment >= 84
        ? `Strong 3–5 year retention backed by ${strengths[0]?.label || 'durability and long-term support'}.`
        : `Moderate long-term outlook; balance upfront value against ${weaknesses[0]?.label || 'long-term upkeep'}.`;

    const whenBetterChoice = `Choose ${alt.name} when ${strengths[0]?.label || criteria[0]?.label} matters most for ${objectivePhrase}${weaknesses[0] ? ` and ${weaknesses[0].label} is an acceptable trade-off` : ''}.`;

    const realWorldGuidance = buildRealWorldGuidance(
      alt,
      intentResult,
      alt.scores || {},
      alt.specs || {},
      entities,
      criteria,
      intentAnalysis
    );

    return {
      ...alt,
      analysis: {
        pros,
        cons,
        risks,
        benefits,
        limitations,
        suitability,
        longTermValue,
        whenBetterChoice,
        realWorldGuidance,
        riskLevel,
        topStrengths: strengths.slice(0, 3).map((s) => s.label),
        watchAreas: weaknesses.slice(0, 2).map((w) => w.label),
      },
    };
  });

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

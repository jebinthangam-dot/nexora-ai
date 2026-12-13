/**
 * Comparison Learning & Suitable Comparison Recommendation Engine
 * Learns from historical SQLite decisions (prioritizing starred, reweighted, and recent comparisons):
 * 1. Learns recurring domain criterion priorities & typical budget range without overriding explicit user constraints.
 * 2. Identifies missing high-fit benchmark peer alternatives from Knowledge Base & user history.
 * 3. Recommends suitable follow-up / next comparisons tailored to the user's learned preferences.
 */

import { KNOWLEDGE_BASE, findCuratedMatch } from './knowledgeBase.js';
import { DOMAIN_PROFILES } from './nlpProcessor.js';

/**
 * Computes learned domain preference weights, typical budget, and winner affinity from stored decisions.
 */
export function buildLearnedUserProfile(pastDecisions = [], targetDomain = null) {
  if (!Array.isArray(pastDecisions) || pastDecisions.length === 0) {
    return {
      totalHistoryCount: 0,
      domainCount: 0,
      topDomains: [],
      learnedCriteriaPriors: [],
      typicalBudget: null,
      favoriteWinners: [],
    };
  }

  const domainCounts = new Map();
  for (const d of pastDecisions) {
    const dom = d.domain || 'general';
    domainCounts.set(dom, (domainCounts.get(dom) || 0) + (d.starred ? 2 : 1));
  }

  const topDomains = [...domainCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([domain, score]) => ({
      domain,
      label: DOMAIN_PROFILES[domain]?.label || domain,
      weightScore: score,
    }));

  const relevant = targetDomain
    ? pastDecisions.filter((d) => d.domain === targetDomain)
    : pastDecisions;

  if (relevant.length === 0) {
    return {
      totalHistoryCount: pastDecisions.length,
      domainCount: 0,
      topDomains,
      learnedCriteriaPriors: [],
      typicalBudget: null,
      favoriteWinners: [],
    };
  }

  const critTotals = new Map();
  const budgets = [];
  const winnerCounts = new Map();

  relevant.forEach((dec, idx) => {
    const recencyWeight = Math.max(0.4, 1 - idx * 0.08);
    const starBoost = dec.starred ? 1.8 : 1.0;
    const sampleWeight = recencyWeight * starBoost;

    for (const c of dec.criteria || []) {
      if (!c?.key) continue;
      const pct = Number(c.weightPercent ?? c.normalizedWeight * 100 ?? 0);
      if (!Number.isFinite(pct) || pct <= 0) continue;
      const curr = critTotals.get(c.key) || {
        key: c.key,
        label: c.label || c.key,
        weightedSum: 0,
        totalSampleWeight: 0,
      };
      curr.weightedSum += pct * sampleWeight;
      curr.totalSampleWeight += sampleWeight;
      critTotals.set(c.key, curr);
    }

    const b = dec.input?.entities?.budget;
    if (b?.amount && Number.isFinite(Number(b.amount))) {
      budgets.push({ amount: Number(b.amount), currency: b.currency || '₹', raw: b.raw });
    }

    const winnerName = dec.recommendation?.recommendedOption;
    if (winnerName) {
      winnerCounts.set(winnerName, (winnerCounts.get(winnerName) || 0) + sampleWeight);
    }
  });

  const learnedCriteriaPriors = [...critTotals.values()]
    .map((entry) => ({
      key: entry.key,
      label: entry.label,
      avgPercent: Math.round((entry.weightedSum / entry.totalSampleWeight) * 10) / 10,
    }))
    .sort((a, b) => b.avgPercent - a.avgPercent)
    .slice(0, 5);

  let typicalBudget = null;
  if (budgets.length > 0) {
    const sortedAmounts = [...budgets].sort((a, b) => a.amount - b.amount);
    const mid = sortedAmounts[Math.floor(sortedAmounts.length / 2)];
    typicalBudget = {
      amount: mid.amount,
      currency: mid.currency,
      formatted: mid.raw || `${mid.currency}${mid.amount.toLocaleString('en-IN')}`,
    };
  }

  const favoriteWinners = [...winnerCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([name]) => name);

  return {
    totalHistoryCount: pastDecisions.length,
    domainCount: relevant.length,
    topDomains,
    learnedCriteriaPriors,
    typicalBudget,
    favoriteWinners,
  };
}

/**
 * Gently calibrates criterion weights from learned domain preferences ONLY when the user did not
 * supply custom explicit weights or detailed workload overrides.
 */
export function applyLearnedWeightPriors({
  criteria = [],
  learnedProfile,
  explicitPreferences = '',
  hasUserReviewedCriteria = false,
}) {
  if (
    hasUserReviewedCriteria ||
    !learnedProfile ||
    learnedProfile.domainCount === 0 ||
    !learnedProfile.learnedCriteriaPriors?.length
  ) {
    return { criteria, weightAdjustmentsApplied: [] };
  }

  const prefLower = String(explicitPreferences || '').toLowerCase();
  const equalShare = 100 / Math.max(1, criteria.length);
  const priorMap = new Map(learnedProfile.learnedCriteriaPriors.map((p) => [p.key, p]));
  const weightAdjustmentsApplied = [];

  const updated = criteria.map((c) => {
    const prior = priorMap.get(c.key);
    // Only boost criteria the user historically prioritized noticeably above average (> 1.15x equal share)
    if (!prior || prior.avgPercent <= equalShare * 1.15) return c;
    // Do not override if the user's explicit prompt already gave a strong boost (>= 8)
    if ((c.weight || 5) >= 8 || (prefLower && prefLower.includes(c.label.toLowerCase().split(' ')[0]))) {
      return c;
    }

    const boost = Math.min(1.6, Math.round(((prior.avgPercent - equalShare) / 10) * 10) / 10);
    if (boost < 0.4) return c;

    weightAdjustmentsApplied.push({
      key: c.key,
      label: c.label,
      boost,
      reason: `Learned priority from ${learnedProfile.domainCount} past comparison(s) (avg ${prior.avgPercent}%)`,
    });

    return {
      ...c,
      weight: Math.min(10, Math.round(((Number(c.weight) || 5) + boost) * 10) / 10),
      weightReason: `${c.weightReason || c.description} + Learned user priority (+${boost})`,
    };
  });

  return { criteria: updated, weightAdjustmentsApplied };
}

/**
 * Recommends suitable missing peer alternatives AND next suitable comparisons based on learned history + KB.
 */
export function suggestSuitableComparisons({
  pastDecisions = [],
  currentDomain = null,
  currentAlternatives = [],
  budget = null,
}) {
  const effectiveDomain =
    currentDomain ||
    buildLearnedUserProfile(pastDecisions).topDomains[0]?.domain ||
    'general';

  const profile = buildLearnedUserProfile(pastDecisions, effectiveDomain);
  const effectiveBudget = budget?.amount || profile.typicalBudget?.amount || null;
  const currentSet = new Set(currentAlternatives.map((a) => String(a || '').toLowerCase().trim()));
  const matchedCurrentIds = new Set(
    currentAlternatives
      .map((a) => findCuratedMatch(a)?.item?.id)
      .filter(Boolean)
  );

  // 1. Missing high-suitability peers from KB in the active domain & budget band
  const domainPeers = KNOWLEDGE_BASE.filter((item) => {
    if (item.domain !== effectiveDomain) return false;
    if (matchedCurrentIds.has(item.id) || currentSet.has(item.name.toLowerCase())) return false;
    if (effectiveBudget && item.priceNumeric && item.priceNumeric > effectiveBudget * 1.18) {
      return false;
    }
    return true;
  });

  const topPriorKeys = profile.learnedCriteriaPriors.slice(0, 2).map((p) => p.key);
  const scoredPeers = domainPeers
    .map((item) => {
      const scoreValues = Object.values(item.scores || {});
      const avgScore = scoreValues.reduce((s, v) => s + v, 0) / (scoreValues.length || 1);
      const priorBonus = topPriorKeys.reduce((acc, k) => acc + ((item.scores?.[k] || 75) - 75) * 0.4, 0);
      return {
        item,
        suitability: Math.round(avgScore + priorBonus),
      };
    })
    .sort((a, b) => b.suitability - a.suitability);

  const missingPeerAlternatives = scoredPeers.slice(0, 2).map(({ item }) => ({
    name: item.name,
    priceEstimate: item.priceEstimate,
    bestFor: item.bestFor,
    reason: topPriorKeys.length
      ? `Strong ${effectiveDomain} benchmark matching your top priorities (${topPriorKeys.join(', ')})`
      : `Top-rated ${effectiveDomain} peer in ${effectiveBudget ? 'your budget range' : 'this category'}`,
  }));

  // 2. Build 2-3 suitable full comparison sets tailored to learned history
  const suitableComparisons = [];
  const seenSignatures = new Set(
    pastDecisions.map((d) =>
      [...(d.alternatives || [])]
        .map((a) => String(a).toLowerCase().trim())
        .sort()
        .join('|')
    )
  );

  const favWinner = profile.favoriteWinners[0];
  if (favWinner && scoredPeers.length > 0) {
    const rival = scoredPeers[0].item;
    const pair = [favWinner, rival.name];
    const sig = [...pair].map((x) => x.toLowerCase()).sort().join('|');
    if (!seenSignatures.has(sig)) {
      const topLabels = profile.learnedCriteriaPriors.slice(0, 2).map((p) => p.label).join(' & ');
      suitableComparisons.push({
        title: `${favWinner} vs ${rival.name}`,
        alternatives: pair,
        domain: effectiveDomain,
        domainLabel: DOMAIN_PROFILES[effectiveDomain]?.label || effectiveDomain,
        description: `Comparing previous top pick ${favWinner} against ${rival.name}${
          profile.typicalBudget ? ` under ${profile.typicalBudget.formatted}` : ''
        }`,
        preferences: topLabels || 'Value, performance and long-term reliability',
        reason: `Challenges your past winner (${favWinner}) against top uncompared peer (${rival.name})${
          topLabels ? ` focusing on your learned priorities: ${topLabels}` : ''
        }.`,
      });
    }
  }

  // Fallback / diverse domain comparison packs filtered away from already-seen pairs
  const curatedPacks = [
    {
      domain: 'education',
      domainLabel: 'Education & Degrees',
      alternatives: ['MCA (Master of Computer Applications)', 'MBA (Master of Business Administration)'],
      description: 'Postgraduate degree comparison after graduation for career growth and ROI',
      preferences: 'placements, career growth, fees ROI',
    },
    {
      domain: 'general',
      domainLabel: 'Real Estate, Cities & Housing',
      alternatives: ['Renting a 2BHK Apartment', 'Buying an Independent Villa'],
      description: 'Housing decision comparing monthly EMI vs rent flexibility, commute, and long-term value',
      preferences: 'monthly budget, commute convenience, long-term flexibility',
    },
    {
      domain: 'general',
      domainLabel: 'Home & Kitchen Appliances',
      alternatives: ['Philips Digital Air Fryer', 'LG Convection Microwave'],
      description: 'Daily kitchen appliance comparison for fast healthy cooking, power bills, and cleanup',
      preferences: 'cooking speed, electricity cost, easy cleaning',
    },
    {
      domain: 'vehicle',
      domainLabel: 'Cars',
      alternatives: ['Tata Nexon EV', 'MG Windsor EV', 'Hyundai Creta'],
      description: 'Daily family commute vehicle balancing safety rating, running cost and range',
      preferences: 'safety, low running cost, comfort',
    },
    {
      domain: 'general',
      domainLabel: 'Business, Startups & Marketing',
      alternatives: ['Google Search Ads', 'Instagram Reels Ads'],
      description: 'Customer acquisition comparison for a small business balancing ROI and ad spend',
      preferences: 'ROI, lead quality, startup budget efficiency',
    },
    {
      domain: 'laptop',
      domainLabel: 'Laptops',
      alternatives: ['Apple MacBook Air M3 (16GB)', 'Lenovo ThinkPad X1 Carbon', 'ASUS ROG Zephyrus G14'],
      description: 'Portable laptop decision for coding, battery endurance and build quality',
      preferences: 'battery life, processor speed, portability',
    },
    {
      domain: 'smartphone',
      domainLabel: 'Smartphones',
      alternatives: ['OnePlus 13', 'Google Pixel 9 Pro', 'Samsung Galaxy S25 Ultra'],
      description: 'Flagship smartphone comparison prioritizing camera, battery life and 5-year updates',
      preferences: 'camera quality, battery backup, clean software',
    },
  ];

  // Prioritize packs in user's top learned domain first
  const orderedPacks = [
    ...curatedPacks.filter((p) => p.domain === effectiveDomain),
    ...curatedPacks.filter((p) => p.domain !== effectiveDomain),
  ];

  for (const pack of orderedPacks) {
    if (suitableComparisons.length >= 3) break;
    const sig = [...pack.alternatives].map((x) => x.toLowerCase()).sort().join('|');
    if (seenSignatures.has(sig)) continue;
    const currSig = [...currentAlternatives].map((x) => x.toLowerCase()).sort().join('|');
    if (currSig && currSig === sig) continue;

    suitableComparisons.push({
      title: pack.alternatives.join(' vs '),
      alternatives: pack.alternatives,
      domain: pack.domain,
      domainLabel: pack.domainLabel || DOMAIN_PROFILES[pack.domain]?.label || pack.domain,
      description: pack.description,
      preferences: pack.preferences,
      reason:
        pack.domain === effectiveDomain && profile.domainCount > 0 && effectiveDomain !== 'general'
          ? `Tailored to your interest in ${pack.domainLabel || DOMAIN_PROFILES[pack.domain]?.label || pack.domain}`
          : `Benchmark comparison in ${pack.domainLabel || DOMAIN_PROFILES[pack.domain]?.label || pack.domain}`,
    });
  }

  return {
    learnedProfile: profile,
    missingPeerAlternatives,
    suitableComparisons,
  };
}

/**
 * Query-Adaptive Intelligence Engine — Module 1: Intent Analyzer
 * Separates confirmed user inputs from inferred signals and genuine unknowns,
 * preventing assumptions from silently masquerading as verified user requirements.
 */

import { recognizeIntent } from './nlpProcessor.js';

const RESTRICTION_PATTERNS = [
  /\b(?:must|need|require|required|mandatory|only|strictly)\s+([a-z0-9\s/+.-]{3,48})/gi,
  /\b(?:under|below|max|maximum|within|no more than)\s+(?:₹|rs\.?|inr|[$€£])?\s*[\d,.]+\s*(?:k|lakhs?|lacs?|crores?|l)?/gi,
];

function extractExplicitRestrictions(text = '', entities = {}) {
  const restrictions = [];
  for (const c of entities.constraints || []) {
    restrictions.push({ type: 'avoid', raw: `avoid ${c}`, target: c });
  }
  for (const pat of RESTRICTION_PATTERNS) {
    const matches = String(text || '').matchAll(pat);
    for (const m of matches) {
      const val = String(m[0] || '').trim().replace(/[.;!?]+$/, '');
      if (val && val.length >= 4 && !restrictions.some((r) => r.raw.toLowerCase() === val.toLowerCase())) {
        restrictions.push({ type: 'requirement', raw: val, target: String(m[1] || val).trim() });
      }
    }
  }
  return restrictions.slice(0, 6);
}

function extractTechnicalRequirements(text = '', domain = 'general', subDomain = null) {
  const reqs = [];
  const checks = [
    [/\b(5g|multi-band)\b/i, '5G connectivity'],
    [/\b(high[- ]write|telemetry|iot|time[- ]series|ingestion)\b/i, 'High-write telemetry / time-series ingestion'],
    [/\b(acid|transactional|joins|relational|sql)\b/i, 'ACID transactions & relational joins'],
    [/\b(json|schemaless|document|sharding|horizontal)\b/i, 'Flexible JSON / horizontal scaling'],
    [/\b(docker|kubernetes|vm|container)\b/i, 'Container / virtualization workload'],
    [/\b(3d|cad|cuda|video editing|rendering|ml|gpu)\b/i, 'Heavy GPU / rendering compute'],
    [/\b(bgmi|codm|gaming|120hz|144hz|fps)\b/i, 'Sustained high-FPS gaming'],
    [/\b(photography|low[- ]light|portrait|stabilization|ois|4k video|raw photo)\b/i, 'Photography & optical stabilization'],
    [/\b(bsc|b\.sc|bca|b\.tech|computer science|commerce|bba)\b/i, 'Academic eligibility / prior degree background'],
    [/\b(home charging|highway|ev|electric|petrol|hybrid)\b/i, 'Powertrain & charging range compatibility'],
    [/\b(bhk|apartment|flat|villa|rent|buy house|commute|locality|family living|neighborhood)\b/i, 'Housing layout, commute access & locality fit'],
    [/\b(nutrition|protein|fiber|sugar|diabetic|keto|vegan|calories|digestion|organic)\b/i, 'Nutritional profile & dietary suitability'],
    [/\b(watt|star rating|inverter|capacity|liters|ton|kitchen|warranty|service center)\b/i, 'Household capacity, energy efficiency & serviceability'],
    [/\b(roi|revenue|profit|startup|customer|conversion|ads|capital|burn|break-even)\b/i, 'Business ROI, capital efficiency & market reach'],
    [/\b(yield|soil|acre|irrigation|water|crop|organic farming|hydroponics|climate)\b/i, 'Crop yield, water/soil efficiency & seasonal resilience'],
  ];
  for (const [rx, label] of checks) {
    if (rx.test(text)) reqs.push(label);
  }
  if (subDomain === 'database' && reqs.length === 0) {
    reqs.push('Data model & query workload compatibility');
  }
  return [...new Set(reqs)];
}

/**
 * Analyzes user query + alternatives + optional Personalize answers and separates
 * Explicit Information, Inferred Information, and Unknown Information.
 */
export function analyzeIntent({
  inputStage,
  nlpIntent = null,
  clarificationAnswers = {},
} = {}) {
  const cleanedDesc = inputStage?.cleanedDescription || '';
  const cleanedPrefs = inputStage?.cleanedPreferences || '';
  const entities = inputStage?.entities || { alternatives: [], budget: null, constraints: [], useCasePhrases: [] };
  const alternatives = entities.alternatives || [];

  const answerText = Object.values(clarificationAnswers || {}).filter(Boolean).join('. ');
  const combinedExplicitText = [cleanedDesc, cleanedPrefs, answerText].filter(Boolean).join(' ').trim();

  const intent = nlpIntent || recognizeIntent(inputStage || { cleanedDescription: '', cleanedPreferences: '', entities, tokens: { meaningfulCount: 0 } });

  const explicitRestrictions = extractExplicitRestrictions(combinedExplicitText, entities);
  const technicalRequirements = extractTechnicalRequirements(combinedExplicitText, intent.domain, intent.subDomain);

  // Determine exact intended use case directly from user phrasing
  const useCases = entities.useCasePhrases || [];
  let intendedUseCase = useCases[0] || '';
  if (!intendedUseCase) {
    if (/\b(photography|camera|portrait|low-light|video)\b/i.test(combinedExplicitText)) {
      intendedUseCase = 'photography & imaging';
    } else if (/\b(iot|telemetry|high-write|ingestion|analytics)\b/i.test(combinedExplicitText)) {
      intendedUseCase = 'high-write telemetry & data engineering';
    } else if (/\b(bsc computer science|cs student|after graduation|career)\b/i.test(combinedExplicitText)) {
      intendedUseCase = `postgraduate decision (${cleanedDesc.slice(0, 60) || intent.domainLabel})`;
    } else if (/\b(apartment|flat|villa|rent|buy house|bhk|relocate|city)\b/i.test(combinedExplicitText)) {
      intendedUseCase = `housing & living choice (${cleanedDesc.slice(0, 60) || intent.domainLabel})`;
    } else if (/\b(air fryer|microwave|ac|fridge|refrigerator|washing machine|water purifier|appliance)\b/i.test(combinedExplicitText)) {
      intendedUseCase = `home & kitchen appliance choice (${cleanedDesc.slice(0, 60) || intent.domainLabel})`;
    } else if (/\b(farming|organic farming|hydroponics|crop|irrigation)\b/i.test(combinedExplicitText)) {
      intendedUseCase = `farming & agricultural choice (${cleanedDesc.slice(0, 60) || intent.domainLabel})`;
    } else if (/\b(marketing|ads|startup|business|franchise|ecommerce)\b/i.test(combinedExplicitText)) {
      intendedUseCase = `business & growth decision (${cleanedDesc.slice(0, 60) || intent.domainLabel})`;
    } else if (cleanedDesc) {
      intendedUseCase = cleanedDesc.slice(0, 90);
    }
  }

  // Primary objective summary anchored in explicit text
  const primaryObjective = intendedUseCase
    ? `Select best option among ${alternatives.join(' vs ') || 'choices'} for ${intendedUseCase}`
    : `Compare ${alternatives.join(' vs ') || 'options'} within ${intent.domainLabel}`;

  // Build explicit vs inferred vs unknown separation (Rule 3.1)
  const explicitInformation = {
    alternatives,
    budget: entities.budget || null,
    intendedUseCase: intendedUseCase || null,
    restrictions: explicitRestrictions,
    technicalRequirements,
    preferencesText: cleanedPrefs || null,
    clarificationAnswers: Object.keys(clarificationAnswers || {}).length > 0 ? clarificationAnswers : null,
  };

  const inferredInformation = {
    domain: intent.domain,
    domainLabel: intent.domainLabel,
    subDomain: intent.subDomain || null,
    domainConfidence: intent.domainConfidence,
    inferredIntent: intent.intent,
    inferredIntentLabel: intent.intentLabel,
    matchedSignals: intent.matchedDomainTerms || [],
    note: 'Inferred from query semantics; never treated as confirmed mandatory requirement unless explicitly stated.',
  };

  const unknownInformation = [];
  if (!entities.budget && !clarificationAnswers?.budget_band && !clarificationAnswers?.exam_budget) {
    unknownInformation.push({
      key: 'budget',
      label: 'Budget Ceiling',
      reason: 'No explicit price or cost cap was specified by the user.',
    });
  }
  if (!intendedUseCase) {
    unknownInformation.push({
      key: 'intended_use',
      label: 'Primary Use Case',
      reason: 'No specific daily workload or end goal was typed in the query.',
    });
  }
  if ((intent.domain === 'education' || intent.domain === 'career') && !/\b(bsc|bca|b\.tech|bcom|bba|commerce|cs|computer science|working)\b/i.test(combinedExplicitText)) {
    unknownInformation.push({
      key: 'background',
      label: 'Academic / Work Background',
      reason: 'Eligibility and learning curve depend on prior degree or work experience.',
    });
  }
  if ((intent.domain === 'vehicle' || intent.domain === 'transportation') && !/\b(city|highway|km|commute|home parking|charg)\b/i.test(combinedExplicitText)) {
    unknownInformation.push({
      key: 'travel_pattern',
      label: 'Daily Distance & Charging Access',
      reason: 'Daily km and charging availability change EV vs ICE/hybrid suitability.',
    });
  }

  const contextSufficiency =
    Boolean(intendedUseCase) && (Boolean(entities.budget) || unknownInformation.length <= 1)
      ? 'high'
      : unknownInformation.length <= 2
      ? 'moderate'
      : 'low';

  return {
    primaryObjective,
    domain: intent.domain,
    domainLabel: intent.domainLabel,
    subDomain: intent.subDomain || null,
    intendedUseCase: intendedUseCase || 'Balanced everyday evaluation',
    budget: entities.budget || null,
    technicalRequirements,
    personalPreferences: cleanedPrefs ? cleanedPrefs.split(/[,;]+/).map((s) => s.trim()).filter(Boolean) : [],
    explicitRestrictions,
    expectedOutcome: `Ranked, evidence-verified decision recommendation for ${alternatives.join(' vs ')}`,
    explicitInformation,
    inferredInformation,
    unknownInformation,
    contextSufficiency,
    intent,
  };
}

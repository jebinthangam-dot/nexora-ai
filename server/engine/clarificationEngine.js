/**
 * Clarification & Context-Aware Personalization Engine
 * Synthesizes query-specific and comparison-specific follow-up questions, avoids asking
 * what the user already stated, maps answers to criterion weight boosts, and scores
 * per-option fit dynamically across any topic.
 */

import { callGeminiAPI, safeParseJsonObject } from './geminiClient.js';

const PAIR_SPECIFIC_RULES = [
  {
    match: (alts) => {
      const joined = alts.join(' ').toLowerCase();
      return /\bmca\b/.test(joined) && /\bmba\b/.test(joined);
    },
    questions: [
      {
        id: 'background',
        question: 'What is your current educational background / graduation stream?',
        affectsCriteria: ['growth', 'demand', 'alignment'],
        options: [
          'Computer Science / BCA / B.Sc CS / IT',
          'Commerce / BBA / Arts / Non-CS',
          'Engineering (Non-CS) or Working Professional',
        ],
        optionBoosts: {
          'Computer Science / BCA / B.Sc CS / IT': { demand: 1.5, growth: 1.5 },
          'Commerce / BBA / Arts / Non-CS': { placements: 1.5, alignment: 1.5 },
        },
        allowCustom: true,
      },
      {
        id: 'career_goal',
        question: 'What role or career path do you see yourself in after MCA vs MBA?',
        affectsCriteria: ['placements', 'growth', 'alignment'],
        options: [
          'Software Developer / AI-ML / Cloud Architect',
          'Product Manager / Business Analyst / Consulting / Finance',
          'Tech Startup Founder or Techno-Managerial Lead',
        ],
        optionBoosts: {
          'Software Developer / AI-ML / Cloud Architect': { demand: 2.0, growth: 1.5 },
          'Product Manager / Business Analyst / Consulting / Finance': { placements: 2.0, financial: 1.0 },
        },
        allowCustom: true,
      },
      {
        id: 'coding_interest',
        question: 'How do you feel about daily programming & technical problem-solving?',
        affectsCriteria: ['growth', 'alignment'],
        options: [
          'I enjoy coding and want deep technical mastery',
          'Okay with basic tech, prefer strategy & people management',
          'No interest in coding — prefer business, marketing, or finance',
        ],
        allowCustom: true,
      },
      {
        id: 'exam_budget',
        question: 'Which entrance exam & fee range fits you better?',
        affectsCriteria: ['financial', 'duration'],
        options: [
          'NIMCET / CUET-PG / TANCET (MCA: ₹1L–₹5L affordable)',
          'CAT / XAT / CMAT (MBA: ₹6L–₹25L top B-schools)',
          'Flexible — looking for highest long-term ROI',
        ],
        optionBoosts: {
          'NIMCET / CUET-PG / TANCET (MCA: ₹1L–₹5L affordable)': { financial: 2.5, duration: 1.0 },
          'CAT / XAT / CMAT (MBA: ₹6L–₹25L top B-schools)': { placements: 2.0, alignment: 1.5 },
        },
        allowCustom: true,
      },
    ],
  },
];

function pairLabel(alternatives = []) {
  if (!alternatives.length) return 'these options';
  if (alternatives.length === 2) return `${alternatives[0]} vs ${alternatives[1]}`;
  return alternatives.slice(0, 3).join(', ');
}

function makeSubDomainQuestions({ subDomain, alternatives, useCase, budget }) {
  const alts = pairLabel(alternatives);
  const optA = alternatives[0] || 'Option A';
  const optB = alternatives[1] || 'Option B';
  const useClause = useCase ? ` for ${useCase}` : '';

  if (subDomain === 'database') {
    return [
      {
        id: 'consistency_vs_flexibility',
        question: `Between ${optA} and ${optB}${useClause}, which data model constraint is non-negotiable?`,
        affectsCriteria: ['acid', 'querying', 'schema'],
        options: [
          'Strict ACID transactions, foreign keys & complex SQL joins',
          'Flexible JSON / nested documents & rapid schema evolution',
          'Balanced — relational core with structured JSON support',
        ],
        optionBoosts: {
          'Strict ACID transactions, foreign keys & complex SQL joins': { acid: 2.5, querying: 2.0 },
          'Flexible JSON / nested documents & rapid schema evolution': { schema: 2.5, scaling: 1.5 },
        },
        allowCustom: true,
      },
      {
        id: 'scale_workload',
        question: `What workload volume do you expect on ${alts}${useClause}?`,
        affectsCriteria: ['scaling', 'querying', 'cost'],
        options: [
          'High-write ingestion / multi-region horizontal sharding',
          'Read-heavy analytics, dashboards & complex reporting queries',
          'Low-to-medium SaaS traffic prioritizing lowest ops overhead',
        ],
        optionBoosts: {
          'High-write ingestion / multi-region horizontal sharding': { scaling: 2.5 },
          'Read-heavy analytics, dashboards & complex reporting queries': { querying: 2.5, acid: 1.0 },
          'Low-to-medium SaaS traffic prioritizing lowest ops overhead': { cost: 2.0, dx: 1.5 },
        },
        allowCustom: true,
      },
      {
        id: 'team_ops',
        question: 'How much database tuning and DevOps overhead can your team handle?',
        affectsCriteria: ['dx', 'cost'],
        options: [
          'Minimal — prefer managed cloud / serverless ergonomics',
          'Full control — self-hosted tuning, extensions & custom indexes',
        ],
        optionBoosts: {
          'Minimal — prefer managed cloud / serverless ergonomics': { dx: 2.0, cost: 1.5 },
        },
        allowCustom: true,
      },
    ];
  }

  if (subDomain === 'framework') {
    return [
      {
        id: 'app_type',
        question: `When choosing between ${optA} and ${optB}${useClause}, what kind of product are you building?`,
        affectsCriteria: ['capability', 'performance', 'ecosystem'],
        options: [
          'SEO-critical content site / SaaS marketing + SSR pages',
          'Interactive web dashboard / heavy client-side state app',
          'Backend API / high-throughput service',
        ],
        optionBoosts: {
          'SEO-critical content site / SaaS marketing + SSR pages': { capability: 2.5, performance: 1.5 },
          'Interactive web dashboard / heavy client-side state app': { ecosystem: 2.0, dx: 2.0 },
          'Backend API / high-throughput service': { performance: 2.5, dx: 1.5 },
        },
        allowCustom: true,
      },
      {
        id: 'team_priority',
        question: `What matters most to your team comparing ${alts}?`,
        affectsCriteria: ['dx', 'demand', 'performance'],
        options: [
          'Fastest developer onboarding & huge hiring/library ecosystem',
          'Smallest runtime footprint & minimal framework magic',
          'Strict conventions, TypeScript safety & long-term maintainability',
        ],
        optionBoosts: {
          'Fastest developer onboarding & huge hiring/library ecosystem': { ecosystem: 2.0, demand: 2.0 },
          'Smallest runtime footprint & minimal framework magic': { performance: 2.5, dx: 1.0 },
        },
        allowCustom: true,
      },
    ];
  }

  if (subDomain === 'ecommerce_platform') {
    return [
      {
        id: 'store_control',
        question: `Between ${optA} and ${optB}${useClause}, how do you want to manage hosting & store customization?`,
        affectsCriteria: ['dx', 'capability', 'lockin'],
        options: [
          'Zero server maintenance — plug-and-play checkout & hosting',
          'Full code/SEO ownership & zero monthly platform lock-in',
          'Hybrid — easy catalog setup with custom storefront branding',
        ],
        optionBoosts: {
          'Zero server maintenance — plug-and-play checkout & hosting': { dx: 2.5, ecosystem: 1.5 },
          'Full code/SEO ownership & zero monthly platform lock-in': { lockin: 2.5, capability: 1.5 },
        },
        allowCustom: true,
      },
      {
        id: 'margin_scale',
        question: `How fee-sensitive are your margins${budget ? ` around ${budget.raw}` : ''}?`,
        affectsCriteria: ['cost', 'ecosystem'],
        options: [
          'Very sensitive — minimize transaction fees & paid plugin costs',
          'Focused on highest checkout conversion & courier integrations',
        ],
        optionBoosts: {
          'Very sensitive — minimize transaction fees & paid plugin costs': { cost: 2.5 },
          'Focused on highest checkout conversion & courier integrations': { ecosystem: 2.0, dx: 1.5 },
        },
        allowCustom: true,
      },
    ];
  }

  if (subDomain === 'credit_card') {
    return [
      {
        id: 'spend_mix',
        question: `Between ${optA} and ${optB}, where does most of your monthly card spend go?`,
        affectsCriteria: ['returns', 'flexibility'],
        options: [
          'Online shopping, dining & UPI everyday bills (want flat cashback)',
          'Flights, hotels & airport lounges (want travel points)',
          'Mixed everyday expenses with ₹0/low annual fee',
        ],
        optionBoosts: {
          'Online shopping, dining & UPI everyday bills (want flat cashback)': { returns: 2.5, usability: 1.0 },
          'Flights, hotels & airport lounges (want travel points)': { flexibility: 2.5, returns: 1.5 },
          'Mixed everyday expenses with ₹0/low annual fee': { cost: 2.5 },
        },
        allowCustom: true,
      },
    ];
  }

  if (subDomain === 'coffee_brewing') {
    return [
      {
        id: 'brew_style',
        question: `Comparing ${optA} vs ${optB}${useClause}, what cup style and morning routine fits you?`,
        affectsCriteria: ['quality', 'usability', 'flexibility'],
        options: [
          'One-touch weekday speed & zero cleanup effort',
          'Richer full-bodied black coffee / fresh bean flavor control',
          'Milk lattes / espresso drinks with low per-cup pod/bean waste',
        ],
        optionBoosts: {
          'One-touch weekday speed & zero cleanup effort': { usability: 2.5 },
          'Richer full-bodied black coffee / fresh bean flavor control': { quality: 2.5, flexibility: 1.5 },
          'Milk lattes / espresso drinks with low per-cup pod/bean waste': { cost: 2.0, quality: 1.5 },
        },
        allowCustom: true,
      },
      {
        id: 'ongoing_cost',
        question: 'How do you feel about ongoing pod/consumable costs vs upfront price?',
        affectsCriteria: ['cost', 'reliability'],
        options: [
          'Minimize per-cup cost & plastic waste (fresh grounds preferred)',
          'Happy paying extra per cup for push-button consistency',
        ],
        optionBoosts: {
          'Minimize per-cup cost & plastic waste (fresh grounds preferred)': { cost: 2.5, reliability: 1.5 },
        },
        allowCustom: true,
      },
    ];
  }

  if (subDomain === 'travel_destination') {
    return [
      {
        id: 'travel_style',
        question: `Comparing ${alts}${useClause}, who is traveling and what pace do you enjoy?`,
        affectsCriteria: ['experience', 'lifestyle', 'practicality'],
        options: [
          'Slow relaxation, scenic cafes & minimal transit hopping',
          'Packed sightseeing, adventure activities & nightlife',
          'Family / group comfort prioritizing safety & smooth logistics',
        ],
        optionBoosts: {
          'Slow relaxation, scenic cafes & minimal transit hopping': { lifestyle: 2.5 },
          'Packed sightseeing, adventure activities & nightlife': { experience: 2.5 },
          'Family / group comfort prioritizing safety & smooth logistics': { practicality: 2.5 },
        },
        allowCustom: true,
      },
    ];
  }

  if (subDomain === 'peripherals_setup') {
    return [
      {
        id: 'desk_workflow',
        question: `Comparing ${optA} vs ${optB}${useClause}, what is your primary desk use case?`,
        affectsCriteria: ['ergonomics', 'performance', 'capability'],
        options: [
          '6–10 hr coding / writing sessions prioritizing ergonomics & quietness',
          'High-FPS gaming or color-accurate photo/video work',
          'Multi-device laptop + desktop switching with clean USB-C setup',
        ],
        optionBoosts: {
          '6–10 hr coding / writing sessions prioritizing ergonomics & quietness': { ergonomics: 2.5 },
          'High-FPS gaming or color-accurate photo/video work': { performance: 2.5 },
          'Multi-device laptop + desktop switching with clean USB-C setup': { capability: 2.5 },
        },
        allowCustom: true,
      },
    ];
  }

  if (subDomain === 'diet_fitness') {
    return [
      {
        id: 'fitness_priority',
        question: `Between ${optA} and ${optB}${useClause}, what outcome is hardest to stay consistent with?`,
        affectsCriteria: ['efficacy', 'sustainability', 'safety'],
        options: [
          'Visible fat loss / strength gains within 8–12 weeks',
          'Sustainable daily habit with low injury/burnout risk',
          'Minimal weekly time commitment & home/budget flexibility',
        ],
        optionBoosts: {
          'Visible fat loss / strength gains within 8–12 weeks': { efficacy: 2.5 },
          'Sustainable daily habit with low injury/burnout risk': { sustainability: 2.5, safety: 1.5 },
          'Minimal weekly time commitment & home/budget flexibility': { cost: 2.0, sustainability: 1.5 },
        },
        allowCustom: true,
      },
    ];
  }

  return null;
}

function buildDomainQuestions({
  domain,
  alternatives = [],
  description = '',
  preferences = '',
  budget = null,
  constraints = [],
  useCasePhrases = [],
  criteria = [],
}) {
  const optA = alternatives[0] || 'Option A';
  const optB = alternatives[1] || 'Option B';
  const alts = pairLabel(alternatives);
  const fullText = `${description} ${preferences}`.toLowerCase();
  const useCase = useCasePhrases?.[0] || '';
  const useClause = useCase ? ` for ${useCase}` : '';

  const hasBudget = Boolean(budget) || /\b(under|below|budget|₹|rs|lakh|\$|cost|price)\b/i.test(fullText);
  const hasWorkload = /\b(gaming|bgmi|camera|photo|video|editing|coding|programming|docker|3d|cad)\b/i.test(fullText);
  const hasFuelSignal = /\b(ev|electric|petrol|diesel|hybrid|cng)\b/i.test(fullText);

  const questions = [];

  if (domain === 'smartphone') {
    const hasAppleVsAndroid =
      /\biphone\b/i.test(alts) && /\b(oneplus|galaxy|pixel|samsung|xiaomi|vivo|iqoo|nothing|android)\b/i.test(alts);

    if (hasAppleVsAndroid) {
      questions.push({
        id: 'ecosystem_vs_hardware',
        question: `Between ${optA} and ${optB}${useClause}, which ecosystem vs hardware trade-off matters more?`,
        affectsCriteria: ['software_updates', 'battery', 'camera'],
        options: [
          'iOS video consistency, AirDrop/Mac sync & 5–6 yr resale value',
          'Fast 80W–100W charging, 120Hz customization & multi-day battery',
          'Pure camera stills & clean bloat-free software',
        ],
        optionBoosts: {
          'iOS video consistency, AirDrop/Mac sync & 5–6 yr resale value': { software_updates: 2.0, camera: 1.5 },
          'Fast 80W–100W charging, 120Hz customization & multi-day battery': { battery: 2.5, value: 1.5 },
        },
        allowCustom: true,
      });
    }

    if (!hasWorkload) {
      questions.push({
        id: 'primary_use',
        question: `On ${alts}, which matters more in daily use: Camera quality or Heavy Gaming?`,
        affectsCriteria: ['camera', 'performance', 'battery'],
        options: [
          'Camera quality, low-light portraits & 4K video',
          'Heavy gaming (BGMI/CODM), sustained FPS & fast charging',
          'Balanced daily work, clean UI & long-term reliability',
        ],
        optionBoosts: {
          'Camera quality, low-light portraits & 4K video': { camera: 2.5 },
          'Heavy gaming (BGMI/CODM), sustained FPS & fast charging': { performance: 2.5, battery: 1.5 },
          'Balanced daily work, clean UI & long-term reliability': { software_updates: 2.0, battery: 1.0 },
        },
        allowCustom: true,
      });
    } else {
      questions.push({
        id: 'longevity_tradeoff',
        question: `Since your query prioritizes ${useCase || 'specific phone performance'}, what secondary trade-off on ${alts} worries you most?`,
        affectsCriteria: ['battery', 'software_updates', 'display'],
        options: [
          'Thermal throttling & battery drain on 5G',
          'OS bloatware or shorter software update years',
          'Service center reach, ergonomics & outdoor display brightness',
        ],
        optionBoosts: {
          'Thermal throttling & battery drain on 5G': { battery: 2.0, connectivity_5g: 1.5 },
          'OS bloatware or shorter software update years': { software_updates: 2.5 },
          'Service center reach, ergonomics & outdoor display brightness': { display: 2.0 },
        },
        allowCustom: true,
      });
    }

    if (!hasBudget) {
      questions.push({
        id: 'budget_band',
        question: `What is your comfortable smartphone budget for ${alts}?`,
        affectsCriteria: ['value'],
        options: [
          'Under ₹30,000 (Value / Mid-range)',
          '₹30,000 – ₹75,000 (Performance Flagship)',
          '₹75,000+ (Ultra Flagship / No strict cap)',
        ],
        optionBoosts: {
          'Under ₹30,000 (Value / Mid-range)': { value: 2.5 },
          '₹30,000 – ₹75,000 (Performance Flagship)': { value: 1.5, performance: 1.0 },
        },
        allowCustom: true,
      });
    }

    questions.push({
      id: 'battery_priority',
      question: `How critical is fast charging & all-day 5G battery endurance on ${alts}?`,
      affectsCriteria: ['battery', 'connectivity_5g'],
      options: [
        'Critical — heavy 5G/hotspot use needing fast top-ups',
        'Moderate — comfortable single-day endurance is plenty',
        'Secondary — camera/ecosystem outweighs charging speed',
      ],
      optionBoosts: {
        'Critical — heavy 5G/hotspot use needing fast top-ups': { battery: 2.5, connectivity_5g: 1.5 },
      },
      allowCustom: true,
    });

    return questions;
  }

  if (domain === 'laptop') {
    if (!hasWorkload) {
      questions.push({
        id: 'workload',
        question: `What is your primary workload when picking between ${optA} and ${optB}?`,
        affectsCriteria: ['performance', 'ram', 'gpu', 'battery'],
        options: [
          'Software coding, Docker, web/AI development',
          'Video editing, 3D/CAD or heavy GPU rendering',
          'Office productivity, college, browsing & travel',
        ],
        optionBoosts: {
          'Software coding, Docker, web/AI development': { performance: 2.0, ram: 2.5 },
          'Video editing, 3D/CAD or heavy GPU rendering': { gpu: 3.0, performance: 1.5 },
          'Office productivity, college, browsing & travel': { battery: 2.5, portability: 2.0 },
        },
        allowCustom: true,
      });
    } else {
      questions.push({
        id: 'portability_vs_thermals',
        question: `For ${useCase || 'your laptop workload'} on ${alts}, which physical trade-off matters more?`,
        affectsCriteria: ['battery', 'portability', 'gpu'],
        options: [
          'Silent fans, under-1.5kg weight & 10+ hr unplugged battery',
          'Higher GPU wattage/RAM headroom even if heavier with charger',
        ],
        optionBoosts: {
          'Silent fans, under-1.5kg weight & 10+ hr unplugged battery': { battery: 2.5, portability: 2.0 },
          'Higher GPU wattage/RAM headroom even if heavier with charger': { gpu: 2.5, ram: 1.5 },
        },
        allowCustom: true,
      });
    }

    questions.push({
      id: 'os_pref',
      question: `Between ${optA} and ${optB}, do you need macOS battery efficiency or Windows/Linux compatibility?`,
      affectsCriteria: ['battery', 'gpu', 'portability'],
      options: [
        'macOS (silent efficiency & Apple ecosystem)',
        'Windows / Linux (CUDA/gaming, ports & upgradable RAM/SSD)',
        'Open to either based on raw engineering fit',
      ],
      allowCustom: true,
    });

    if (!hasBudget) {
      questions.push({
        id: 'budget_band',
        question: 'What is your target laptop budget ceiling?',
        affectsCriteria: ['value', 'storage'],
        options: [
          'Under ₹75,000 (Student / Value)',
          '₹75,000 – ₹1,40,000 (Pro / Ultrabook)',
          '₹1,40,000+ (Workstation / Creator)',
        ],
        allowCustom: true,
      });
    }

    return questions;
  }

  if (domain === 'vehicle' || domain === 'transportation') {
    questions.push({
      id: 'daily_usage',
      question: `For ${alts}${useClause}, what does your typical daily travel route look like?`,
      affectsCriteria: ['efficiency', 'mileage', 'practicality'],
      options: [
        'Short city commute (under 35 km/day) with predictable parking',
        'Heavy daily commute (40–100 km/day) in mixed traffic',
        'Frequent 250+ km highway road trips across cities',
      ],
      optionBoosts: {
        'Heavy daily commute (40–100 km/day) in mixed traffic': { efficiency: 2.5, mileage: 2.0, practicality: 1.5 },
        'Frequent 250+ km highway road trips across cities': { safety: 2.0, performance: 1.5, reliability: 1.5 },
      },
      allowCustom: true,
    });

    if (!hasFuelSignal) {
      questions.push({
        id: 'fuel_pref',
        question: `Comparing ${optA} vs ${optB}, how practical is EV home charging for you?`,
        affectsCriteria: ['efficiency', 'cost', 'reliability'],
        options: [
          'EV friendly — I have dedicated parking/charging for low ₹/km savings',
          'Petrol / Hybrid preferred — instant refueling & zero highway range wait',
          'Open to either depending on total 5-year cost & safety',
        ],
        allowCustom: true,
      });
    } else {
      questions.push({
        id: 'ownership_priority',
        question: `With your ${useCase || 'travel'} focus, what matters most over 5 years of owning ${alts}?`,
        affectsCriteria: ['safety', 'cost', 'reliability'],
        options: [
          '5-star safety & highway stability',
          'Lowest routine maintenance, spares & strong resale value',
          'Rear-seat / rider comfort & suspension on rough roads',
        ],
        optionBoosts: {
          '5-star safety & highway stability': { safety: 2.5 },
          'Lowest routine maintenance, spares & strong resale value': { cost: 2.0, reliability: 2.0 },
          'Rear-seat / rider comfort & suspension on rough roads': { practicality: 2.5 },
        },
        allowCustom: true,
      });
    }

    if (!hasBudget) {
      questions.push({
        id: 'budget_band',
        question: `What budget ceiling applies to ${alts}?`,
        affectsCriteria: ['cost'],
        options:
          domain === 'transportation'
            ? ['Under ₹1.5 Lakh', '₹1.5 Lakh – ₹3.5 Lakh', 'Flexible for best safety & comfort']
            : ['Under ₹12 Lakh', '₹12 Lakh – ₹20 Lakh', '₹20 Lakh+ (Premium SUV / EV)'],
        allowCustom: true,
      });
    }

    return questions;
  }

  if (domain === 'education' || domain === 'career') {
    questions.push({
      id: 'background',
      question: `Comparing ${alts}${useClause}, what is your current academic or work background?`,
      affectsCriteria: ['skills', 'demand', 'growth'],
      options: [
        'Computer Science / IT / Technical background',
        'Business / Management / Commerce / Non-Tech',
        'Working professional (2+ yrs) planning a pivot or upgrade',
      ],
      allowCustom: true,
    });
    questions.push({
      id: 'career_goal',
      question: `Over the next 3–5 years, what outcome should ${optA} or ${optB} maximize for you?`,
      affectsCriteria: ['growth', 'placements', 'financial', 'lifestyle'],
      options: [
        'Highest compensation & placement upside',
        'Long-term technical / leadership skill compounding',
        'Predictable work-life balance & lower financial risk',
      ],
      optionBoosts: {
        'Highest compensation & placement upside': { financial: 2.5, placements: 2.0 },
        'Long-term technical / leadership skill compounding': { growth: 2.5, demand: 1.5 },
        'Predictable work-life balance & lower financial risk': { lifestyle: 2.5 },
      },
      allowCustom: true,
    });
    return questions;
  }

  if (domain === 'healthcare') {
    return [
      {
        id: 'clinical_goal',
        question: `Between ${optA} and ${optB}${useClause}, what clinical trade-off matters most?`,
        affectsCriteria: ['efficacy', 'safety', 'risk'],
        options: [
          'Strongest peer-reviewed clinical efficacy',
          'Minimal side effects & gentle long-term safety',
          'Practical daily adherence & affordable out-of-pocket cost',
        ],
        optionBoosts: {
          'Strongest peer-reviewed clinical efficacy': { efficacy: 2.5, evidence: 2.0 },
          'Minimal side effects & gentle long-term safety': { safety: 2.5, risk: 2.0 },
          'Practical daily adherence & affordable out-of-pocket cost': { accessibility: 2.0, cost: 2.0 },
        },
        allowCustom: true,
      },
      {
        id: 'medical_context',
        question: 'What health context applies (always confirm medical choices with a clinician)?',
        affectsCriteria: ['safety', 'accessibility'],
        options: [
          'General preventive / everyday wellness',
          'Existing condition or concurrent medication sensitivity',
          'Short-term recovery / targeted symptom relief',
        ],
        allowCustom: true,
      },
    ];
  }

  if (domain === 'insurance') {
    return [
      {
        id: 'cover_goal',
        question: `Comparing ${optA} vs ${optB}${useClause}, what policy factor is non-negotiable?`,
        affectsCriteria: ['safety', 'coverage', 'exclusions', 'cost'],
        options: [
          'High claim settlement ratio & zero room-rent sub-limits',
          'Lowest annual premium for essential protection',
          'Short waiting period & broad cashless hospital/garage network',
        ],
        optionBoosts: {
          'High claim settlement ratio & zero room-rent sub-limits': { safety: 2.5, coverage: 2.0 },
          'Lowest annual premium for essential protection': { cost: 2.5 },
          'Short waiting period & broad cashless hospital/garage network': { exclusions: 2.0, network: 2.0 },
        },
        allowCustom: true,
      },
    ];
  }

  if (domain === 'cloud' || domain === 'productivity' || domain === 'finance' || domain === 'audio') {
    const c0 = criteria[0];
    const c1 = criteria[1];
    const c2 = criteria[2] || criteria[1];
    return [
      {
        id: 'primary_tradeoff',
        question: `Between ${optA} and ${optB}${useClause}, which core capability would you prioritize first?`,
        affectsCriteria: [c0?.key, c1?.key].filter(Boolean),
        options: [
          `${c0?.label || 'Top Capability'} — maximize strength even if cost/complexity is higher`,
          `${c1?.label || 'Practical Reliability'} — smoother daily speed & predictable control`,
          `${c2?.label || 'Cost & Flexibility'} — keep recurring fees and lock-in low`,
        ].filter(Boolean),
        optionBoosts: {
          [`${c0?.label || 'Top Capability'} — maximize strength even if cost/complexity is higher`]: c0 ? { [c0.key]: 2.5 } : {},
          [`${c1?.label || 'Practical Reliability'} — smoother daily speed & predictable control`]: c1 ? { [c1.key]: 2.5 } : {},
          [`${c2?.label || 'Cost & Flexibility'} — keep recurring fees and lock-in low`]: c2 ? { [c2.key]: 2.5 } : {},
        },
        allowCustom: true,
      },
      {
        id: 'scale_horizon',
        question: `How long and intensively will you rely on ${optA} vs ${optB}?`,
        affectsCriteria: criteria.slice(0, 3).map((c) => c.key),
        options: [
          'Heavy daily production / 3+ year commitment',
          'Light solo / short-term trial with easy switching later',
          ...(constraints.length > 0 ? [`Strict constraint: avoid ${constraints[0]}`] : []),
        ],
        allowCustom: true,
      },
    ];
  }

  // Dynamic questions tailored directly to the user's criteria, alternatives & query for unlisted topics
  const topA = criteria[0] || { key: 'fit_use_case', label: 'Core Fit' };
  const topB = criteria[1] || { key: 'performance', label: 'Execution' };
  const costCrit = criteria.find((c) => ['value', 'cost', 'financial'].includes(c.key)) || criteria[2];

  const dynamicQs = [
    {
      id: 'pair_tradeoff',
      question: `When deciding between ${optA} and ${optB}${useClause}, which priority tips the scale?`,
      affectsCriteria: [topA.key, topB.key, costCrit?.key].filter(Boolean),
      options: [
        `Maximize ${topA.label} specifically for ${useCase || 'my main goal'}`,
        `Best balance of ${topB.label} & low daily friction`,
        costCrit ? `Stay strictly focused on ${costCrit.label}` : 'Lowest upfront cost & zero lock-in',
      ],
      optionBoosts: {
        [`Maximize ${topA.label} specifically for ${useCase || 'my main goal'}`]: { [topA.key]: 2.5 },
        [`Best balance of ${topB.label} & low daily friction`]: { [topB.key]: 2.5 },
        ...(costCrit ? { [`Stay strictly focused on ${costCrit.label}`]: { [costCrit.key]: 2.5 } } : {}),
      },
      allowCustom: true,
    },
    {
      id: 'usage_intensity',
      question: `How frequently will you use ${optA} or ${optB}${useClause}?`,
      affectsCriteria: criteria.slice(0, 4).map((c) => c.key),
      options: [
        'Every day — ergonomics, durability & low upkeep matter most',
        'Occasional / project-based — peak output & lower total spend win',
        constraints.length > 0
          ? `Non-negotiable: must avoid ${constraints.join(', ')}`
          : 'Beginner-friendly setup with minimal learning curve',
      ],
      allowCustom: true,
    },
  ];

  if (!hasBudget && costCrit) {
    dynamicQs.push({
      id: 'budget_flexibility',
      question: `How strict is your budget when comparing ${alts}?`,
      affectsCriteria: [costCrit.key],
      options: [
        'Strict budget — lowest ongoing & upfront cost takes priority',
        'Flexible — willing to pay more if real-world quality justifies it',
      ],
      optionBoosts: {
        'Strict budget — lowest ongoing & upfront cost takes priority': { [costCrit.key]: 2.5 },
        'Flexible — willing to pay more if real-world quality justifies it': { [topA.key]: 1.5, [topB.key]: 1.0 },
      },
      allowCustom: true,
    });
  }

  return dynamicQs;
}

/**
 * Generates query- & comparison-specific follow-up questions plus detected query context pills.
 */
export function generateClarifyingQuestions({
  alternatives = [],
  domain = 'general',
  subDomain = null,
  domainLabel = '',
  description = '',
  preferences = '',
  budget = null,
  constraints = [],
  useCasePhrases = [],
  criteria = [],
} = {}) {
  const detectedContext = [];
  if (domainLabel) detectedContext.push(`Category: ${domainLabel}`);
  if (budget?.raw) detectedContext.push(`Budget: ${budget.raw}`);
  if (useCasePhrases?.[0]) detectedContext.push(`Goal: ${useCasePhrases[0]}`);
  if (constraints?.length > 0) detectedContext.push(`Avoid: ${constraints.slice(0, 2).join(', ')}`);

  for (const rule of PAIR_SPECIFIC_RULES) {
    if (rule.match(alternatives)) {
      return {
        isPairSpecific: true,
        isLlmTailored: false,
        detectedContext,
        questions: rule.questions,
      };
    }
  }

  if (subDomain) {
    const subQs = makeSubDomainQuestions({
      subDomain,
      alternatives,
      useCase: useCasePhrases?.[0] || '',
      budget,
    });
    if (subQs) {
      return {
        isPairSpecific: true,
        isLlmTailored: false,
        detectedContext,
        questions: subQs,
      };
    }
  }

  return {
    isPairSpecific: false,
    isLlmTailored: false,
    detectedContext,
    questions: buildDomainQuestions({
      domain,
      alternatives,
      description,
      preferences,
      budget,
      constraints,
      useCasePhrases,
      criteria,
    }),
  };
}

/**
 * Optional fast server-side LLM refiner for follow-up questions on nuanced user queries.
 * Always falls back cleanly to the deterministic questions if unavailable or malformed.
 */
export async function enhanceClarifyingQuestionsWithLLM({
  alternatives = [],
  description = '',
  preferences = '',
  domainLabel = '',
  criteria = [],
  baseQuestions = [],
  preferredProvider = 'auto',
  model = null,
} = {}) {
  const mode = String(preferredProvider || 'auto').toLowerCase();
  if (mode === 'autonomous') {
    return { questions: baseQuestions, isLlmTailored: false };
  }

  const geminiKey = process.env.GEMINI_API_KEY;
  const openAiKey = process.env.OPENAI_API_KEY;
  if ((!geminiKey && !openAiKey) || !description.trim() || alternatives.length < 2) {
    return { questions: baseQuestions, isLlmTailored: false };
  }

  const validKeys = criteria.map((c) => `${c.key} (${c.label})`).join(', ');
  const prompt = `You are designing 3 concise, high-signal Personalize questions for a decision tool.
Comparing: ${alternatives.join(' vs ')}
Category: ${domainLabel}
User already typed: "${description}" ${preferences ? `| Priorities: "${preferences}"` : ''}
Available metric keys: ${validKeys}

Rules:
- NEVER ask about budget or requirements the user already clearly stated above.
- Name the actual options (${alternatives.join(' / ')}) and reference the user's stated situation.
- Every question must map to 1-2 metric keys from the list above in "affectsCriteria".
- Return ONLY valid JSON:
{
  "questions": [
    {
      "id": "q1_slug",
      "question": "Specific question naming the options and use case?",
      "affectsCriteria": ["metric_key"],
      "options": ["Concrete choice A", "Concrete choice B", "Concrete choice C"]
    }
  ]
}`;

  const tryGemini = async () => {
    if (!geminiKey) return null;
    const res = await callGeminiAPI({
      apiKey: geminiKey,
      model: model || undefined,
      text: prompt,
      temperature: 0.25,
      responseMimeType: 'application/json',
    });
    return res?.text || null;
  };

  const tryOpenAI = async () => {
    if (!openAiKey) return null;
    const r = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${openAiKey}`,
      },
      body: JSON.stringify({
        model: model || 'gpt-4o-mini',
        temperature: 0.25,
        response_format: { type: 'json_object' },
        messages: [{ role: 'user', content: prompt }],
      }),
      signal: AbortSignal.timeout(10000),
    });
    if (!r.ok) return null;
    const j = await r.json();
    return j?.choices?.[0]?.message?.content || null;
  };

  try {
    let rawJsonText = null;
    if (mode === 'openai') {
      rawJsonText = await tryOpenAI();
    } else if (mode === 'gemini') {
      rawJsonText = await tryGemini();
    } else {
      rawJsonText = (await tryGemini()) || (await tryOpenAI());
    }

    if (!rawJsonText) return { questions: baseQuestions, isLlmTailored: false };
    const parsed = safeParseJsonObject(rawJsonText);
    const allowedSet = new Set(criteria.map((c) => c.key));
    const cleaned = (parsed?.questions || [])
      .filter((q) => q && q.question && Array.isArray(q.options) && q.options.length >= 2)
      .slice(0, 4)
      .map((q, idx) => ({
        id: String(q.id || `custom_q_${idx + 1}`).replace(/[^a-z0-9_]/gi, '_'),
        question: String(q.question).trim(),
        affectsCriteria: (q.affectsCriteria || []).filter((k) => allowedSet.has(k)),
        options: q.options.map((o) => String(o).trim()).filter(Boolean).slice(0, 4),
        allowCustom: true,
      }));

    if (cleaned.length >= 2) {
      return { questions: cleaned, isLlmTailored: true };
    }
  } catch {
    // Clean deterministic fallback
  }

  return { questions: baseQuestions, isLlmTailored: false };
}

/**
 * Normalizes clarification answers + free-text description/preferences into a unified user profile signal.
 */
export function buildUserProfileText({ description = '', preferences = '', clarificationAnswers = {} }) {
  const answerText = Object.values(clarificationAnswers || {})
    .filter(Boolean)
    .join(' ');
  return `${description} ${preferences} ${answerText}`.toLowerCase().trim();
}

/**
 * Computes deterministic criterion weight boosts from Personalize answers + custom typed answers.
 */
export function computePersonalizeWeightAdjustments({
  questions = [],
  clarificationAnswers = {},
  criteria = [],
  profileText = '',
}) {
  const boostByKey = {};
  const boostReasons = {};

  const addBoost = (key, delta, reason) => {
    if (!key) return;
    boostByKey[key] = (boostByKey[key] || 0) + delta;
    if (reason) {
      boostReasons[key] = boostReasons[key] || [];
      if (!boostReasons[key].includes(reason)) boostReasons[key].push(reason);
    }
  };

  for (const q of questions || []) {
    const chosen = clarificationAnswers?.[q.id];
    if (!chosen || !String(chosen).trim()) continue;
    const chosenStr = String(chosen).trim();

    if (q.optionBoosts?.[chosenStr]) {
      for (const [k, d] of Object.entries(q.optionBoosts[chosenStr])) {
        addBoost(k, Number(d) || 0, `Personalize: "${chosenStr.slice(0, 42)}"`);
      }
      continue;
    }

    // Semantic match from free-text/LLM-generated option against criteria labels/descriptions
    const chosenLower = chosenStr.toLowerCase();
    const affected = Array.isArray(q.affectsCriteria) ? q.affectsCriteria : [];
    let matchedCriterion = false;

    for (const c of criteria) {
      const tokens = `${c.label} ${c.key} ${c.description || ''}`
        .toLowerCase()
        .split(/[^a-z0-9]+/)
        .filter((w) => w.length >= 4);
      const hits = tokens.filter((t) => chosenLower.includes(t));
      if (hits.length > 0) {
        addBoost(c.key, Math.min(2.5, 1.0 + hits.length * 0.6), `Personalize emphasis on "${hits[0]}"`);
        matchedCriterion = true;
      }
    }

    if (!matchedCriterion && affected.length > 0) {
      addBoost(affected[0], 1.5, `Personalize focus (${q.id})`);
    }
  }

  // Fallback keyword tuning when free-text mentions budget/speed/safety directly
  if (/\b(budget|cheap|low cost|affordable|save|strict budget)\b/i.test(profileText)) {
    for (const c of criteria) {
      if (['value', 'cost', 'financial'].includes(c.key) && !boostByKey[c.key]) {
        addBoost(c.key, 1.5, 'Budget constraint in Personalize profile');
      }
    }
  }

  return { boostByKey, boostReasons };
}

/**
 * Evaluates personalized profile fit for an alternative given user's background & clarification answers.
 * Combines domain rules + semantic overlap between the user's typed profile and option attributes.
 */
export function evaluateAlternativeProfileFit({ alternative, profileText, intentResult, criteria = [] }) {
  if (!profileText) {
    return {
      fitScoreDelta: 0,
      fitPercent: Math.min(95, Math.round(alternative.weightedScore || 75)),
      fitReasons: [],
    };
  }

  const nameLower = `${alternative.name || ''} ${alternative.category || ''} ${alternative.bestFor || ''}`.toLowerCase();
  const fullAltBlob = `${nameLower} ${alternative.summary || ''} ${(alternative.pros || []).join(' ')} ${JSON.stringify(
    alternative.specs || {}
  )}`.toLowerCase();

  let delta = 0;
  const fitReasons = [];

  const sanitizedProfile = profileText.replace(/\bnon-cs\b/gi, 'non_cs').replace(/no interest in coding/gi, 'avoids_coding');

  const isTechUser =
    /\b(cs|computer science|bca|b\.sc cs|it|software|coding|programming|developer|engineer|ai|ml|cloud|nimcet|tech)\b/i.test(
      sanitizedProfile
    );
  const isMgmtUser =
    /\b(management|consulting|finance|marketing|bba|commerce|business|product manager|strategy|cat|xat|avoids_coding|non_cs|people management|leadership|non-coding)\b/i.test(
      sanitizedProfile
    );
  const wantsCoding = /\b(enjoy coding|love coding|technical mastery|software developer|ai-ml|architect|coding)\b/i.test(
    sanitizedProfile
  );
  const avoidsCoding = /\b(avoids_coding|away from coding|prefer strategy|prefer business)\b/i.test(sanitizedProfile);

  const isEduOrCareer = intentResult?.domain === 'career' || intentResult?.domain === 'education';
  const isTechnicalOption =
    isEduOrCareer &&
    (/\b(mca|master of computer|m\.tech|software|sde|developer|technical|engineering|b\.tech|bca)\b/i.test(nameLower) ||
      (alternative.profileTags || []).includes('technical_cs'));
  const isManagementOption =
    isEduOrCareer &&
    (/\b(mba|master of business|management|consulting|finance|product|pgdm)\b/i.test(nameLower) ||
      (alternative.profileTags || []).includes('management_business'));

  if (isTechnicalOption) {
    if (isTechUser) {
      delta += 9;
      fitReasons.push('Directly builds on your CS/IT background instead of starting from scratch');
    }
    if (wantsCoding) {
      delta += 7;
      fitReasons.push('Aligns with your preference for coding & deep technical problem-solving');
    }
    if (avoidsCoding && !isTechUser) {
      delta -= 10;
      fitReasons.push('Heavy programming curriculum conflicts with your non-coding preference');
    }
  }

  if (isManagementOption) {
    if (isMgmtUser && !wantsCoding) {
      delta += 10;
      fitReasons.push('Matches your career interest in management, strategy, product, or finance');
    }
    if (isTechUser && wantsCoding && !isMgmtUser) {
      delta -= 6;
      fitReasons.push('Shifts focus away from hands-on coding where your CS background already shines');
    }
    if (isTechUser && /\b(product manager|techno-managerial|startup founder|leadership)\b/i.test(profileText)) {
      delta += 6;
      fitReasons.push('Combines your technical background with business & leadership leverage');
    }
  }

  if (intentResult?.domain === 'vehicle' || intentResult?.domain === 'transportation') {
    const cityHomeCharge = /\b(city|home parking|running cost|₹1\/km|electric|ev|short city)\b/i.test(profileText);
    const highwayNoCharge = /\b(highway|no home|range anxiety|multi-state|charging access uncertain|petrol|diesel|touring)\b/i.test(profileText);
    const isEV = /\b(ev|electric|nexon\.ev|windsor|ather|ola|chetak)\b/i.test(nameLower);
    if (isEV && cityHomeCharge) {
      delta += 7;
      fitReasons.push('Ideal for daily city commute with low EV running cost savings');
    } else if (isEV && highwayNoCharge) {
      delta -= 6;
      fitReasons.push('Charging stops/home charger dependency requires extra planning for frequent highways');
    } else if (!isEV && highwayNoCharge) {
      delta += 8;
      fitReasons.push('Eliminates range anxiety for frequent intercity highway travel');
    }
  }

  if (/\b(apple|iphone|mac|ios|airdrop)\b/i.test(profileText) && /\b(apple|iphone|macbook|airpods)\b/i.test(fullAltBlob)) {
    delta += 5;
    fitReasons.push('Matches your Apple ecosystem preference');
  }
  if (/\b(android|fast charging|value|affordable|budget|low fee|low cost)\b/i.test(profileText) && (alternative.scores?.value >= 85 || alternative.scores?.cost >= 85 || alternative.scores?.financial >= 85)) {
    delta += 4;
    fitReasons.push('Strong alignment with your budget & value priority');
  }
  if (/\b(gaming|bgmi|fps|3d|cad|rtx)\b/i.test(profileText) && /\b(gaming|144hz|snapdragon 8|bgmi|rtx)\b/i.test(fullAltBlob)) {
    delta += 5;
    fitReasons.push('Tailored for high-FPS gaming / GPU workloads');
  }

  // Dynamic keyword resonance only when topic is unlisted ('general') or sub-domain specific
  if (delta === 0 && (intentResult?.domain === 'general' || intentResult?.subDomain)) {
    const profileTokens = profileText
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length >= 5 && !/^(which|prefer|between|about|option|should|would|looking|prioritize|balance|matter)$/.test(w));
    const uniqueResonant = [...new Set(profileTokens)].filter((tok) => fullAltBlob.includes(tok));
    if (uniqueResonant.length >= 2 && fitReasons.length < 3) {
      delta += Math.min(3, uniqueResonant.length);
      fitReasons.push(`Matches your stated focus (${uniqueResonant.slice(0, 3).join(', ')})`);
    }
  }

  // Highlight alignment with top user-weighted criteria without double-counting weighted score
  const topHighWeight = [...(criteria || [])]
    .sort((a, b) => (b.weight || 0) - (a.weight || 0))
    .slice(0, 2);
  for (const c of topHighWeight) {
    const cScore = alternative.breakdown?.[c.key]?.rawScore ?? alternative.scores?.[c.key] ?? 0;
    if (cScore >= 88 && fitReasons.length < 3) {
      fitReasons.push(`Excels on your high-priority metric: ${c.label} (${cScore}/100)`);
    }
  }

  const clampedDelta = Math.max(-12, Math.min(16, Math.round(delta * 10) / 10));
  return {
    fitScoreDelta: clampedDelta,
    fitReasons: [...new Set(fitReasons)].slice(0, 4),
  };
}

/**
 * Generates clear, honest "Why [Option] is Best" + "When to Choose Another" explanation for EVERY alternative,
 * citing concrete score gaps vs peer alternatives and user profile fit.
 */
export function buildPerOptionExplanation({ alternative, allAlternatives = [], criteria, intentResult, fitInfo }) {
  const sortedCriteria = [...criteria].sort(
    (a, b) => (alternative.breakdown?.[b.key]?.rawScore ?? 0) - (alternative.breakdown?.[a.key]?.rawScore ?? 0)
  );
  const top1 = sortedCriteria[0];
  const top2 = sortedCriteria[1] || top1;
  const s1 = alternative.breakdown?.[top1?.key]?.rawScore ?? 80;
  const s2 = alternative.breakdown?.[top2?.key]?.rawScore ?? 75;

  const peer = allAlternatives.find((a) => a.name !== alternative.name);
  let biggestLeadNote = '';
  if (peer) {
    let bestLead = null;
    for (const c of criteria) {
      const gap = (alternative.breakdown?.[c.key]?.rawScore ?? 0) - (peer.breakdown?.[c.key]?.rawScore ?? 0);
      if (!bestLead || gap > bestLead.gap) bestLead = { label: c.label, gap };
    }
    if (bestLead && bestLead.gap >= 3) {
      biggestLeadNote = ` (+${bestLead.gap} pts ahead of ${peer.name} in ${bestLead.label})`;
    }
  }

  const isWinner = alternative.rank === 1;
  const prosSnippet = (alternative.analysis?.pros || alternative.pros || []).slice(0, 2).join('; ');
  const consSnippet = (alternative.analysis?.cons || alternative.cons || [])[0] || '';

  const whyBest =
    alternative.whyBestTemplate ||
    `${alternative.name} stands out for ${alternative.bestFor || intentResult.domainLabel}. Its biggest strengths are ${top1?.label} (${s1}/100)${biggestLeadNote} and ${top2?.label} (${s2}/100)${prosSnippet ? ` — specifically: ${prosSnippet}` : ''}.`;

  const whyChooseOverOthers = isWinner
    ? fitInfo.fitReasons.length > 0
      ? `Best overall match for your profile because: ${fitInfo.fitReasons.join('; ')}.`
      : `Leads all compared options with a ${alternative.weightedScore}/100 personalized weighted score.`
    : consSnippet
    ? `Choose ${alternative.name} if ${top1?.label} is your top priority over overall balance (watch out: ${consSnippet}).`
    : `Strong alternative if ${alternative.bestFor} matches your personal goals.`;

  return {
    name: alternative.name,
    rank: alternative.rank,
    weightedScore: alternative.weightedScore,
    profileFitDelta: fitInfo.fitScoreDelta,
    profileFitPercent: Math.max(
      45,
      Math.min(99, Math.round(alternative.weightedScore + (fitInfo.fitScoreDelta > 0 ? 3 : 0)))
    ),
    isRecommended: isWinner,
    bestFor: alternative.bestFor,
    whyBest,
    whyChooseOverOthers,
    fitReasons: fitInfo.fitReasons,
    keyStrengths: [
      top1 ? `${top1.label}: ${s1}/100` : null,
      top2 ? `${top2.label}: ${s2}/100` : null,
    ].filter(Boolean),
    mainCaveat: consSnippet,
  };
}

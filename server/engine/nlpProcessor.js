/**
 * Stage 3: NLP Processing Module (matches Nexora AI Block Diagram)
 * - Intent Recognition (domain classification + decision posture)
 * - Criteria Extraction (automatic criterion selection + preference-based weight inference)
 */

export const DOMAIN_PROFILES = {
  smartphone: {
    id: 'smartphone',
    label: 'Smartphones & Mobile Devices',
    keywords: [
      'phone', 'smartphone', 'iphone', 'galaxy', 'pixel', 'oneplus', 'xiaomi', 'samsung',
      'iqoo', 'vivo', 'oppo', 'realme', 'redmi', 'poco', 'nothing', 'motorola', 'bgmi',
      'camera', 'battery', '5g', 'ios', 'android', 'amoled', 'oled', 'snapdragon', 'chip',
      'megapixel', 'charging', 'display', 'mobile', 'flagship', 's24', 's25', 'pro max'
    ],
    defaultCriteria: [
      { key: 'performance', label: 'Performance & Chipset', weight: 8, higherIsBetter: true, description: 'CPU/GPU speed, RAM efficiency, and thermal stability' },
      { key: 'camera', label: 'Camera Quality', weight: 8, higherIsBetter: true, description: 'Photo/video fidelity, low-light capture, zoom & stabilization' },
      { key: 'battery', label: 'Battery & Charging', weight: 8, higherIsBetter: true, description: 'Battery endurance (mAh / screen-on hours) and fast-charge speed' },
      { key: 'display', label: 'Display & Build', weight: 7, higherIsBetter: true, description: 'Panel brightness, refresh rate, color accuracy, durability' },
      { key: 'value', label: 'Price & Value', weight: 7, higherIsBetter: true, description: 'Cost-to-feature ratio and resale/longevity value' },
      { key: 'ecosystem', label: 'Software & Ratings', weight: 7, higherIsBetter: true, description: 'OS update longevity, AI features, and user satisfaction ratings' },
    ],
  },
  laptop: {
    id: 'laptop',
    label: 'Laptops & Computing',
    keywords: [
      'laptop', 'macbook', 'thinkpad', 'xps', 'notebook', 'ultrabook', 'pc', 'windows',
      'macos', 'ram', 'ssd', 'gpu', 'cpu', 'm3', 'm4', 'ryzen', 'intel', 'coding',
      'programming', 'portability', 'keyboard', 'trackpad', 'workstation', 'gaming laptop'
    ],
    defaultCriteria: [
      { key: 'performance', label: 'Compute & Graphics', weight: 9, higherIsBetter: true, description: 'Multi-core CPU, GPU acceleration, and sustained workloads' },
      { key: 'battery', label: 'Battery Endurance', weight: 8, higherIsBetter: true, description: 'Unplugged runtime during real productivity tasks' },
      { key: 'portability', label: 'Portability & Build', weight: 7, higherIsBetter: true, description: 'Weight, chassis rigidity, thermal acoustics, and ports' },
      { key: 'display', label: 'Display & Ergonomics', weight: 7, higherIsBetter: true, description: 'Resolution, brightness, keyboard & trackpad comfort' },
      { key: 'value', label: 'Price & Upgradability', weight: 7, higherIsBetter: true, description: 'Total cost of ownership, RAM/storage value, repairability' },
      { key: 'ecosystem', label: 'OS & User Ratings', weight: 6, higherIsBetter: true, description: 'Software compatibility, reliability, and owner reviews' },
    ],
  },
  cloud: {
    id: 'cloud',
    label: 'Cloud & Software Platforms',
    keywords: [
      'aws', 'azure', 'gcp', 'google cloud', 'cloud', 'kubernetes', 'serverless', 'saas',
      'database', 'postgres', 'mongodb', 'react', 'vue', 'nextjs', 'angular', 'framework',
      'api', 'hosting', 'vercel', 'supabase', 'firebase', 'devops', 'enterprise', 'latency'
    ],
    defaultCriteria: [
      { key: 'capability', label: 'Feature Breadth & Ecosystem', weight: 8, higherIsBetter: true, description: 'Service maturity, integrations, and tooling ecosystem' },
      { key: 'performance', label: 'Performance & Reliability', weight: 9, higherIsBetter: true, description: 'SLA uptime, latency, scalability, and throughput' },
      { key: 'dx', label: 'Developer Experience', weight: 8, higherIsBetter: true, description: 'Documentation, onboarding curve, CLI/SDK ergonomics' },
      { key: 'cost', label: 'Cost Efficiency & Pricing', weight: 8, higherIsBetter: true, description: 'Predictability, free tier, and scaling cost efficiency' },
      { key: 'security', label: 'Security & Compliance', weight: 7, higherIsBetter: true, description: 'IAM granularity, compliance certifications, data governance' },
      { key: 'lockin', label: 'Flexibility & Low Lock-In', weight: 6, higherIsBetter: true, description: 'Portability, open standards, and migration ease' },
    ],
  },
  vehicle: {
    id: 'vehicle',
    label: 'Vehicles, Bikes & Electric Mobility (India)',
    keywords: [
      'car', 'ev', 'electric', 'tesla', 'suv', 'sedan', 'hybrid', 'range', 'mileage',
      'mpg', 'horsepower', 'autopilot', 'charging', 'safety', 'commute', 'byd', 'rivian',
      'tata', 'nexon', 'curvv', 'punch', 'mahindra', 'xuv', 'maruti', 'suzuki', 'hyundai',
      'creta', 'windsor', 'mg', 'kia', 'honda', 'toyota', 'vehicle', 'drive', 'ground clearance',
      'bike', 'motorcycle', 'scooter', 'royal enfield', 'himalayan', 'ktm', 'ather', 'ola', 'cc'
    ],
    defaultCriteria: [
      { key: 'efficiency', label: 'Range & Fuel Efficiency', weight: 8, higherIsBetter: true, description: 'Real-world range, MPGe/MPG, and charging/refuel convenience' },
      { key: 'performance', label: 'Driving Dynamics', weight: 7, higherIsBetter: true, description: 'Acceleration, handling, ride comfort, and cabin quietness' },
      { key: 'safety', label: 'Safety & Driver Tech', weight: 9, higherIsBetter: true, description: 'Crash ratings, ADAS reliability, and infotainment UX' },
      { key: 'practicality', label: 'Space & Practicality', weight: 7, higherIsBetter: true, description: 'Cargo capacity, rear seating, and everyday usability' },
      { key: 'cost', label: 'Price & Running Cost', weight: 8, higherIsBetter: true, description: 'Purchase price, insurance, maintenance, and depreciation' },
      { key: 'reliability', label: 'Reliability & Ratings', weight: 8, higherIsBetter: true, description: 'Long-term dependability, warranty, and owner satisfaction' },
    ],
  },
  audio: {
    id: 'audio',
    label: 'Audio & Headphones',
    keywords: [
      'headphone', 'headphones', 'earbuds', 'airpods', 'sony', 'bose', 'sennheiser',
      'anc', 'noise cancelling', 'sound', 'audio', 'bass', 'microphone', 'comfort', 'xm5', 'xm4'
    ],
    defaultCriteria: [
      { key: 'sound', label: 'Sound Quality', weight: 9, higherIsBetter: true, description: 'Clarity, soundstage, frequency balance, and codec support' },
      { key: 'anc', label: 'Noise Cancellation (ANC)', weight: 8, higherIsBetter: true, description: 'Active attenuation across travel and office noise' },
      { key: 'comfort', label: 'Comfort & Ergonomics', weight: 8, higherIsBetter: true, description: 'Clamping force, earpad breathability, long-session fit' },
      { key: 'battery', label: 'Battery & Connectivity', weight: 7, higherIsBetter: true, description: 'Playback hours, multipoint Bluetooth, fast charging' },
      { key: 'calls', label: 'Call Quality & Features', weight: 6, higherIsBetter: true, description: 'Microphone clarity, transparency mode, companion app' },
      { key: 'value', label: 'Price & Build Value', weight: 7, higherIsBetter: true, description: 'Materials durability and price-to-performance ratio' },
    ],
  },
  finance: {
    id: 'finance',
    label: 'Finance, Investing & Banking (India)',
    keywords: [
      'zerodha', 'groww', 'upstox', 'angel one', 'kite', 'demat', 'broker', 'stock', 'stocks',
      'mutual fund', 'sip', 'fd', 'fixed deposit', 'gold', 'nifty', 'etf', 'insurance', 'term plan',
      'credit card', 'loan', 'emi', 'tax', 'sebi', 'amc', 'portfolio', 'investing', 'trading', 'mf'
    ],
    defaultCriteria: [
      { key: 'cost', label: 'Fees, Brokerage & Charges', weight: 9, higherIsBetter: true, description: 'Account opening, AMC, brokerage, and expense ratio efficiency' },
      { key: 'returns', label: 'Expected Returns & Upside', weight: 8, higherIsBetter: true, description: 'Long-term wealth compounding or feature ROI' },
      { key: 'usability', label: 'App UX & Execution Speed', weight: 8, higherIsBetter: true, description: 'Order execution speed, UI simplicity, and analytics tools' },
      { key: 'safety', label: 'SEBI Trust & Risk Protection', weight: 9, higherIsBetter: true, description: 'Regulatory safety, capital protection, and track record' },
      { key: 'flexibility', label: 'Liquidity & Product Range', weight: 7, higherIsBetter: true, description: 'Stocks, F&O, direct MFs, IPOs, and withdrawal ease' },
    ],
  },
  productivity: {
    id: 'productivity',
    label: 'AI Tools & Productivity Software',
    keywords: [
      'notion', 'obsidian', 'chatgpt', 'gemini', 'claude', 'copilot', 'perplexity', 'ai tool',
      'notes', 'workspace', 'markdown', 'second brain', 'subscription', 'llm', 'assistant'
    ],
    defaultCriteria: [
      { key: 'capability', label: 'AI & Core Capability', weight: 9, higherIsBetter: true, description: 'Intelligence, automation, and feature depth' },
      { key: 'usability', label: 'UX & Daily Workflow Speed', weight: 8, higherIsBetter: true, description: 'Ease of use, mobile/offline speed, and learning curve' },
      { key: 'cost', label: 'Subscription Value (INR)', weight: 8, higherIsBetter: true, description: 'Free tier generosity and ₹/month pricing value' },
      { key: 'privacy', label: 'Privacy & Data Ownership', weight: 7, higherIsBetter: true, description: 'Local-first control, export options, and data governance' },
      { key: 'ecosystem', label: 'Plugins & Integrations', weight: 7, higherIsBetter: true, description: 'Extensions, APIs, and cross-platform sync' },
    ],
  },
  career: {
    id: 'career',
    label: 'Career, Education & Life Decisions',
    keywords: [
      'job', 'offer', 'career', 'university', 'college', 'degree', 'masters', 'mba', 'mca', 'bca',
      'startup', 'corporate', 'remote', 'salary', 'relocate', 'city', 'school', 'course',
      'bootcamp', 'freelance', 'investment', 'rent', 'buy', 'house', 'coding', 'management',
      'iit', 'nit', 'iim', 'gate', 'cat', 'nimcet', 'tancet', 'upsc', 'mtech', 'btech', 'lpa', 'ctc',
      'bengaluru', 'bangalore', 'hyderabad', 'pune', 'mumbai', 'chennai', 'delhi', 'noida', 'gurgaon'
    ],
    defaultCriteria: [
      { key: 'growth', label: 'Long-Term Growth & Upside', weight: 9, higherIsBetter: true, description: 'Skill compounding, career trajectory, and future optionality' },
      { key: 'financial', label: 'Financial Return & Stability', weight: 8, higherIsBetter: true, description: 'Compensation/ROI, upfront cost, and financial runway' },
      { key: 'lifestyle', label: 'Work-Life & Wellbeing', weight: 8, higherIsBetter: true, description: 'Stress level, flexibility, commute, and daily satisfaction' },
      { key: 'risk', label: 'Risk Resilience', weight: 7, higherIsBetter: true, description: 'Downside protection, stability, and reversibility' },
      { key: 'alignment', label: 'Personal Goal Alignment', weight: 8, higherIsBetter: true, description: 'Fit with stated values, passion, and 3-5 year vision' },
    ],
  },
  general: {
    id: 'general',
    label: 'General Multi-Criteria Decision',
    keywords: [],
    defaultCriteria: [
      { key: 'quality', label: 'Overall Quality & Capability', weight: 8, higherIsBetter: true, description: 'Core effectiveness and feature strength' },
      { key: 'performance', label: 'Performance & Reliability', weight: 8, higherIsBetter: true, description: 'Consistency, speed, and real-world dependability' },
      { key: 'usability', label: 'Usability & Experience', weight: 7, higherIsBetter: true, description: 'Ease of use, convenience, and learning curve' },
      { key: 'value', label: 'Cost & Value for Money', weight: 8, higherIsBetter: true, description: 'Financial efficiency relative to delivered benefits' },
      { key: 'risk', label: 'Risk & Long-Term Viability', weight: 7, higherIsBetter: true, description: 'Longevity, support, and downside resilience' },
      { key: 'ratings', label: 'User Sentiment & Reviews', weight: 6, higherIsBetter: true, description: 'Community consensus and overall satisfaction' },
    ],
  },
};

const INTENT_PATTERNS = [
  {
    intent: 'value_optimization',
    label: 'Best Value & Budget Optimization',
    patterns: ['budget', 'cheap', 'affordable', 'value', 'cost', 'worth', 'price', 'under', 'save'],
    boostCriteria: ['value', 'cost', 'financial'],
  },
  {
    intent: 'performance_maximization',
    label: 'Peak Performance & Capability',
    patterns: ['best', 'pro', 'gaming', 'heavy', 'fast', 'power', 'flagship', 'top', 'performance', 'benchmark'],
    boostCriteria: ['performance', 'capability', 'quality', 'growth'],
  },
  {
    intent: 'reliability_low_risk',
    label: 'Low-Risk & Long-Term Reliability',
    patterns: ['reliable', 'long-term', 'safe', 'stable', 'durable', 'warranty', 'support', 'years', 'future-proof'],
    boostCriteria: ['reliability', 'risk', 'safety', 'ecosystem', 'security'],
  },
  {
    intent: 'daily_usability',
    label: 'Everyday Usability & Experience',
    patterns: ['daily', 'travel', 'comfort', 'easy', 'portable', 'lightweight', 'battery', 'camera', 'commute', 'work-life'],
    boostCriteria: ['battery', 'camera', 'comfort', 'portability', 'usability', 'lifestyle', 'dx'],
  },
];

// Keyword -> criterion key boost map for inferring custom weights from natural language
const CRITERION_SIGNAL_KEYWORDS = {
  camera: ['camera', 'photo', 'photography', 'video', 'zoom', 'portrait', 'selfie', 'low-light', 'vlog'],
  battery: ['battery', 'charging', 'charge', 'endurance', 'all-day', 'screen-on', 'mah'],
  performance: ['performance', 'speed', 'fast', 'gaming', 'cpu', 'gpu', 'chip', 'multitask', 'render', 'benchmark', 'latency'],
  display: ['display', 'screen', 'oled', 'amoled', '120hz', 'brightness', 'hdr', 'resolution'],
  value: ['price', 'budget', 'cheap', 'value', 'cost', 'affordable', 'expensive', 'money', 'worth'],
  cost: ['price', 'budget', 'cheap', 'value', 'cost', 'affordable', 'expensive', 'pricing', 'free tier'],
  ecosystem: ['software', 'update', 'ecosystem', 'ios', 'android', 'ai', 'support', 'rating', 'reviews'],
  portability: ['light', 'lightweight', 'compact', 'portable', 'travel', 'thin', 'weight'],
  sound: ['sound', 'audio', 'music', 'bass', 'clarity', 'audiophile'],
  anc: ['anc', 'noise', 'quiet', 'flight', 'commute', 'office'],
  safety: ['safety', 'crash', 'adas', 'autopilot', 'family'],
  growth: ['growth', 'learning', 'career', 'upside', 'promotion', 'skills', 'opportunity'],
  financial: ['salary', 'pay', 'compensation', 'equity', 'roi', 'cost', 'tuition', 'debt'],
  lifestyle: ['balance', 'remote', 'stress', 'flexibility', 'hours', 'commute', 'wellbeing'],
  security: ['security', 'compliance', 'gdpr', 'soc2', 'privacy', 'encryption'],
  dx: ['developer', 'easy', 'docs', 'typescript', 'dx', 'setup', 'simple'],
};

function containsTerm(haystack, term) {
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`\\b${escaped}\\b`, 'i').test(haystack);
}

/**
 * Classifies the decision domain and user intent from tokens + alternatives.
 */
export function recognizeIntent({ cleanedDescription, cleanedPreferences, entities, tokens }) {
  const haystack = `${cleanedDescription} ${cleanedPreferences} ${entities.alternatives.join(' ')}`.toLowerCase();

  let bestDomain = DOMAIN_PROFILES.general;
  let bestScore = 0;
  const domainMatches = {};

  for (const [domainKey, profile] of Object.entries(DOMAIN_PROFILES)) {
    if (domainKey === 'general') continue;
    let hits = 0;
    const matchedTerms = [];
    for (const kw of profile.keywords) {
      if (containsTerm(haystack, kw)) {
        hits += kw.includes(' ') ? 2 : 1;
        matchedTerms.push(kw);
      }
    }
    domainMatches[domainKey] = { hits, matchedTerms };
    if (hits > bestScore) {
      bestScore = hits;
      bestDomain = profile;
    }
  }

  // Detect primary intent posture
  let detectedIntent = {
    intent: 'balanced_evaluation',
    label: 'Balanced Multi-Criteria Trade-Off',
    confidence: 0.72,
    boostCriteria: [],
    matchedSignals: [],
  };

  let maxIntentHits = 0;
  for (const candidate of INTENT_PATTERNS) {
    const matched = candidate.patterns.filter((p) => containsTerm(haystack, p));
    if (matched.length > maxIntentHits) {
      maxIntentHits = matched.length;
      detectedIntent = {
        intent: candidate.intent,
        label: candidate.label,
        confidence: Math.min(0.96, 0.72 + matched.length * 0.06),
        boostCriteria: candidate.boostCriteria,
        matchedSignals: matched,
      };
    }
  }

  // If budget was extracted, reinforce value orientation
  if (entities.budget && !detectedIntent.boostCriteria.includes('value')) {
    detectedIntent.boostCriteria = [...detectedIntent.boostCriteria, 'value', 'cost', 'financial'];
  }

  return {
    domain: bestDomain.id,
    domainLabel: bestDomain.label,
    domainConfidence: bestScore > 0 ? Math.min(0.98, 0.65 + bestScore * 0.07) : 0.6,
    matchedDomainTerms: domainMatches[bestDomain.id]?.matchedTerms || [],
    intent: detectedIntent.intent,
    intentLabel: detectedIntent.label,
    intentConfidence: detectedIntent.confidence,
    matchedIntentSignals: detectedIntent.matchedSignals,
    boostCriteria: detectedIntent.boostCriteria,
    tokenCountAnalyzed: tokens.meaningfulCount,
  };
}

/**
 * Extracts evaluation criteria and dynamically adjusts weights from user's NLP context
 * or preserves custom user-supplied criteria.
 */
export function extractCriteria({ intentResult, customCriteria, cleanedDescription, cleanedPreferences }) {
  // If user explicitly provided custom criteria with weights, validate and use them
  if (Array.isArray(customCriteria) && customCriteria.length >= 2) {
    const sanitized = customCriteria
      .filter((c) => c && c.label && String(c.label).trim().length > 0)
      .map((c, idx) => ({
        key: c.key || slugify(c.label) || `criterion_${idx + 1}`,
        label: String(c.label).trim(),
        weight: clampWeight(Number(c.weight) || 5),
        higherIsBetter: c.higherIsBetter !== false,
        description: c.description || 'User-defined evaluation criterion',
        source: 'user_defined',
      }));

    if (sanitized.length >= 2) {
      return {
        mode: 'custom',
        criteria: sanitized,
        nlpAdjustments: [],
      };
    }
  }

  const profile = DOMAIN_PROFILES[intentResult.domain] || DOMAIN_PROFILES.general;
  const text = `${cleanedDescription} ${cleanedPreferences}`.toLowerCase();
  const nlpAdjustments = [];

  const criteria = profile.defaultCriteria.map((base) => {
    let weight = base.weight;
    const reasons = [];

    // Boost from detected intent posture
    if (intentResult.boostCriteria.includes(base.key)) {
      weight += 1.5;
      reasons.push(`aligned with ${intentResult.intentLabel}`);
    }

    // Boost from explicit keyword mentions in description/preferences
    const keywords = CRITERION_SIGNAL_KEYWORDS[base.key] || [base.key];
    const matched = keywords.filter((kw) => containsTerm(text, kw));
    if (matched.length > 0) {
      const boost = Math.min(2.5, 1 + matched.length * 0.6);
      weight += boost;
      reasons.push(`emphasized via "${matched.slice(0, 2).join(', ')}"`);
    }

    const finalWeight = clampWeight(Math.round(weight * 10) / 10);
    if (reasons.length > 0) {
      nlpAdjustments.push({
        criterion: base.label,
        baseWeight: base.weight,
        adjustedWeight: finalWeight,
        reason: reasons.join('; '),
      });
    }

    return {
      ...base,
      weight: finalWeight,
      source: reasons.length > 0 ? 'nlp_inferred' : 'domain_default',
    };
  });

  return {
    mode: 'ai_extracted',
    criteria,
    nlpAdjustments,
  };
}

export function processNLP(inputResult, customCriteria = null) {
  const intentResult = recognizeIntent(inputResult);
  const criteriaResult = extractCriteria({
    intentResult,
    customCriteria,
    cleanedDescription: inputResult.cleanedDescription,
    cleanedPreferences: inputResult.cleanedPreferences,
  });

  return {
    intent: intentResult,
    criteria: criteriaResult.criteria,
    criteriaMode: criteriaResult.mode,
    nlpAdjustments: criteriaResult.nlpAdjustments,
  };
}

function clampWeight(w) {
  return Math.max(1, Math.min(10, Number.isFinite(w) ? w : 5));
}

function slugify(str) {
  return String(str)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
}

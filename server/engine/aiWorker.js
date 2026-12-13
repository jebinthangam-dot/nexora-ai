/**
 * Autonomous AI Research Worker
 * Researches arbitrary products, services, or concepts without manual user specs:
 * 1. Optional Cloud LLM (Gemini / OpenAI) or Local Free LLM (Ollama on localhost:11434)
 * 2. Live Web & Knowledge Gathering (Wikipedia Search + Full Extract/Infobox + DuckDuckGo Instant Answer + Web Snippets)
 * 3. Intelligent NLP Spec, Price, Rating & Sentiment Extractor producing evidence-backed scores, pros, cons, risks & benefits
 */

import { searchWebLive } from './webSearch.js';

/**
 * Queries clean multi-source live knowledge (Wikipedia + DuckDuckGo IA + Tech Insights) for an option.
 */
async function gatherLiveKnowledge(query, log) {
  log(`Searching live knowledge sources for "${query}"...`);
  const res = await searchWebLive(query);
  if (res.wiki) {
    log(`Retrieved Wikipedia dossier: "${res.wiki.title}" (${res.wiki.extract.length} chars)`);
  }
  if (res.ddg?.abstract) {
    log(`Retrieved instant summary from DuckDuckGo knowledge graph`);
  }
  if (res.techHits?.length > 0) {
    log(`Found ${res.techHits.length} technical community references`);
  }
  return res;
}

/**
 * Checks if a local Ollama server is running and extracts structured JSON via local LLM.
 */
async function tryOllamaStructuredResearch({ optionName, domainLabel, description, preferences, criteria, contextText, llmConfig, log }) {
  const endpoint = llmConfig?.ollamaUrl || process.env.OLLAMA_URL || 'http://127.0.0.1:11434';
  try {
    const tagsRes = await fetch(`${endpoint}/api/tags`, { signal: AbortSignal.timeout(800) });
    if (!tagsRes.ok) return null;
    const tagsJson = await tagsRes.json();
    const availableModel = llmConfig?.model || tagsJson?.models?.[0]?.name;
    if (!availableModel) return null;

    log(`Connected to local Ollama (${availableModel}) for "${optionName}"...`);
    const criteriaLines = criteria.map((c) => `"${c.key}": <0-100 int for ${c.label}>`).join(', ');
    const prompt = `You are Nexora AI Worker (India Edition). Research "${optionName}" in domain "${domainLabel}".
User Context: ${description || 'General comparison'}
Preferences: ${preferences || 'Balanced'}
Retrieved Context: ${contextText.slice(0, 1500)}

Return ONLY valid JSON:
{
  "category": "short label",
  "summary": "2-sentence overview with Indian market relevance",
  "priceEstimate": "INR price like ₹49,999 or ₹12.50 Lakh or N/A",
  "userRating": 4.5,
  "specs": { "Key1": "val1", "Key2": "val2", "Key3": "val3", "Key4": "val4" },
  "scores": { ${criteriaLines} },
  "pros": ["pro 1", "pro 2", "pro 3"],
  "cons": ["con 1", "con 2"],
  "risks": ["risk 1", "risk 2"],
  "benefits": ["benefit 1", "benefit 2"],
  "bestFor": "short persona"
}`;

    const genRes = await fetch(`${endpoint}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: availableModel,
        prompt,
        format: 'json',
        stream: false,
      }),
      signal: AbortSignal.timeout(20000),
    });
    if (!genRes.ok) return null;
    const genJson = await genRes.json();
    if (!genJson?.response) return null;
    const parsed = JSON.parse(genJson.response);
    return { ...parsed, modelUsed: availableModel };
  } catch {
    return null;
  }
}

/**
 * Extracts concrete technical specifications, INR/USD pricing, and ratings from raw retrieved text.
 */
export function extractStructuredFactsFromText(text, domain, intentResult = null) {
  const specs = {};
  if (!text) return { specs, detectedPrice: null, detectedPriceNumeric: null };
  const subDomain = intentResult?.subDomain || null;

  // Extract INR price (₹ or Rs or Lakh) or USD ($) price
  let detectedPrice = null;
  let detectedPriceNumeric = null;
  const inrMatch = text.match(/(?:₹|Rs\.?\s*)(\d[\d,]*(?:\.\d+)?)\s*(lakh|lac|crore|cr)?/i);
  if (inrMatch) {
    const rawNum = parseFloat(inrMatch[1].replace(/,/g, ''));
    const unit = (inrMatch[2] || '').toLowerCase();
    const mult = unit.startsWith('c') ? 10000000 : unit.startsWith('l') ? 100000 : 1;
    if (!Number.isNaN(rawNum) && rawNum > 100) {
      detectedPriceNumeric = Math.round(rawNum * mult);
      detectedPrice = unit
        ? `₹${inrMatch[1]} ${inrMatch[2]}`
        : `₹${detectedPriceNumeric.toLocaleString('en-IN')}`;
    }
  } else {
    const usdMatch = text.match(/\$\s*(\d[\d,]*(?:\.\d+)?)/);
    if (usdMatch) {
      const rawUsd = parseFloat(usdMatch[1].replace(/,/g, ''));
      if (!Number.isNaN(rawUsd) && rawUsd >= 5) {
        detectedPriceNumeric = Math.round(rawUsd);
        detectedPrice = `$${rawUsd.toLocaleString('en-US')}`;
      }
    }
  }

  // Extract processor / chipset
  const chipMatch = text.match(
    /(Snapdragon\s+[A-Za-z0-9\s+]{2,22}|Apple\s+(?:A\d+|M\d+)(?:\s+Pro|\s+Max)?|MediaTek\s+Dimensity\s+\d+|Google\s+Tensor\s+G\d+|Intel\s+Core\s+[A-Za-z0-9\s-]{2,18}|AMD\s+Ryzen\s+[A-Za-z0-9\s-]{2,18})/i
  );
  if (chipMatch) specs['Processor / Chipset'] = chipMatch[1].trim();

  // Extract battery / range
  const batteryMatch = text.match(/(\d{3,5}\s*mAh|\d{2,3}(?:\.\d+)?\s*kWh|\d{2,3}\s*Wh)/i);
  if (batteryMatch) specs['Battery Capacity'] = batteryMatch[1].trim();

  const chargingMatch = text.match(/(\d{2,3}\s*W\s*(?:fast\s*)?(?:charging|SuperVOOC|FlashCharge|wired))/i);
  if (chargingMatch) specs['Charging'] = chargingMatch[1].trim();

  // Extract camera
  const camMatch = text.match(
    /(\d{2,3}\s*MP(?:\s+(?:Zeiss|Leica|Hasselblad|Sony|main|triple|quad|dual|camera|sensor)){0,2})/i
  );
  if (camMatch) specs['Camera'] = camMatch[1].trim();

  // Extract display
  const displayMatch = text.match(
    /(\d\.\d{1,2}["-]?\s*(?:inch|")?\s*(?:LTPO\s+)?(?:AMOLED|OLED|IPS|Retina|LCD)(?:\s+\d{2,3}\s*Hz)?)/i
  );
  if (displayMatch) specs['Display'] = displayMatch[1].trim();

  // Extract RAM & Storage
  const ramMatch = text.match(/(\d{1,3}\s*GB\s*(?:LPDDR\dX?|DDR\d|Unified\s+Memory|RAM))/i);
  if (ramMatch) specs['RAM'] = ramMatch[1].trim();

  const storageMatch = text.match(/(\d{3,4}\s*GB\s*(?:NVMe\s*)?SSD|\d\s*TB\s*(?:NVMe\s*)?SSD|\d{3}\s*GB\s*UFS\s*[\d.]+)/i);
  if (storageMatch) specs['Storage'] = storageMatch[1].trim();

  // Extract safety rating & software update support
  const safetyMatch = text.match(/([45][- ]star\s*(?:GNCAP|BNCAP|Euro\s*NCAP|safety))/i);
  if (safetyMatch) specs['Safety Rating'] = safetyMatch[1].trim();

  const updateMatch = text.match(/(\d\s+years?\s+(?:of\s+)?(?:OS|Android|software|security)\s+updates)/i);
  if (updateMatch) specs['Software Updates'] = updateMatch[1].trim();

  // Extract range / mileage for vehicles & transportation
  const rangeMatch = text.match(/(\d{3}\s*km\s*(?:range|ARAI|claimed)?|\d{2}(?:\.\d)?\s*km\/?l)/i);
  if (rangeMatch && (domain === 'vehicle' || domain === 'transportation')) {
    specs['Range / Mileage'] = rangeMatch[1].trim();
  }

  // Non-electronics domain & topic extractors (only recorded when found in retrieved text)
  if (subDomain === 'real_estate' || /\b(bhk|sq\.?\s*ft|carpet area|rent|villa|apartment|flat)\b/i.test(text)) {
    const bhkMatch = text.match(/\b([1-5]\s*BHK|studio apartment|independent villa|penthouse)\b/i);
    if (bhkMatch) specs['Property Configuration'] = bhkMatch[1].trim();
    const areaMatch = text.match(/(\d{3,5}\s*(?:sq\.?\s*ft|sqft|sq\.?\s*m))/i);
    if (areaMatch) specs['Floor Area'] = areaMatch[1].trim();
  }

  if (domain === 'education' || /\b(duration|semester|nimcet|cat|cuet|gate|placement|eligibility)\b/i.test(text)) {
    const durMatch = text.match(/(\d(?:\.\d)?\s*(?:years?|months?|semesters?)\s*(?:full[- ]time|program|course|degree)?)/i);
    if (durMatch) specs['Program Duration'] = durMatch[1].trim();
    const examMatch = text.match(/\b(NIMCET|CAT|XAT|CMAT|CUET[- ]PG|CUET|GATE|NEET|JEE|TANCET|GMAT|GRE)\b/);
    if (examMatch) specs['Key Entrance Exam'] = examMatch[1].trim();
    const ctcMatch = text.match(/(?:median|average|highest)?\s*(?:package|ctc|salary)[^.\n]{0,20}(₹\s*\d+(?:\.\d+)?\s*(?:LPA|lakhs?))/i);
    if (ctcMatch) specs['Reported Placement Package'] = ctcMatch[1].trim();
  }

  if (domain === 'career') {
    const lpaMatch = text.match(/(₹\s*\d+(?:\.\d+)?\s*(?:[-–]\s*\d+(?:\.\d+)?)?\s*LPA|\$\d{2,3}k(?:\/yr)?)/i);
    if (lpaMatch) specs['Typical Compensation'] = lpaMatch[1].trim();
    const modeMatch = text.match(/\b(remote|hybrid|on-site|work from home)\b/i);
    if (modeMatch) specs['Work Mode'] = modeMatch[1].trim();
  }

  if (subDomain === 'home_appliances') {
    const capMatch = text.match(/(\d+(?:\.\d+)?\s*(?:L|litres?|liters|kg|ton|tons))\b/i);
    if (capMatch) specs['Capacity'] = capMatch[1].trim();
    const starMatch = text.match(/([345][- ]star\s*(?:BEE|energy|inverter)?)/i);
    if (starMatch) specs['Energy Efficiency Rating'] = starMatch[1].trim();
    const wattMatch = text.match(/(\d{3,4}\s*W(?:att)?)/i);
    if (wattMatch) specs['Power Rating'] = wattMatch[1].trim();
  }

  if (subDomain === 'food_diet' || /\b(protein|calories|kcal|fiber|glycemic)\b/i.test(text)) {
    const protMatch = text.match(/(\d{1,3}(?:\.\d+)?\s*g\s*(?:of\s*)?protein)/i);
    if (protMatch) specs['Protein Content'] = protMatch[1].trim();
    const fiberMatch = text.match(/(\d{1,2}(?:\.\d+)?\s*g\s*(?:dietary\s*)?fiber)/i);
    if (fiberMatch) specs['Dietary Fiber'] = fiberMatch[1].trim();
    const kcalMatch = text.match(/(\d{2,4}\s*k?cal)/i);
    if (kcalMatch) specs['Energy / Calories'] = kcalMatch[1].trim();
  }

  if (subDomain === 'agriculture') {
    const yieldMatch = text.match(/(\d+(?:\.\d+)?\s*(?:tons?|tonnes?|quintals?|kg)\/(?:acre|hectare|plant))/i);
    if (yieldMatch) specs['Reported Yield'] = yieldMatch[1].trim();
    const waterMatch = text.match(/(\d{2,3}%\s*(?:less\s*)?water\s*(?:saving|usage|reduction)?)/i);
    if (waterMatch) specs['Water Efficiency'] = waterMatch[1].trim();
  }

  if (domain === 'insurance' || domain === 'finance') {
    const csrMatch = text.match(/(\d{2}(?:\.\d+)?%\s*(?:claim\s*settlement|CSR|CAGR|p\.a\.|interest))/i);
    if (csrMatch) specs['Key Financial / Claim Metric'] = csrMatch[1].trim();
  }

  // Extract release year (for electronics/vehicles only — avoids random year clutter in essays)
  const yearMatch = text.match(/\b(202[2-6])\b/);
  if (yearMatch && ['smartphone', 'laptop', 'vehicle', 'transportation', 'audio'].includes(domain)) {
    specs['Model / Release Year'] = yearMatch[1];
  }

  return { specs, detectedPrice, detectedPriceNumeric };
}

const POSITIVE_SIGNALS = [
  'flagship', 'leading', 'award', 'fast', 'efficient', 'reliable', '5-star', 'oled', 'amoled',
  '120hz', '144hz', 'snapdragon 8', 'm4', 'm3', 'open-source', 'popular', 'durable', 'affordable',
  'best-selling', 'long battery', 'titanium', 'waterproof', 'ip68', 'ip69', 'high performance',
];

const RISK_CAVEAT_SIGNALS = [
  'expensive', 'heavy', 'throttling', 'warm', 'heating', 'no charger', 'proprietary',
  'limited', 'bloatware', 'soldered', 'lower', 'discontinued', 'delay', 'shortage', 'wait time',
];

const CRITERION_EVIDENCE_HINTS = {
  camera: /\b(zeiss|leica|hasselblad|ois|50mp|200mp|48mp|periscope|telephoto|4k)\b/i,
  low_light: /\b(night|low[- ]light|f\/1\.[4-8]|ois|1-inch|lytia|imx|nightography)\b/i,
  stabilization: /\b(ois|gimbal|sensor[- ]shift|eis|stabilization|action mode)\b/i,
  portrait_zoom: /\b(portrait|telephoto|periscope|3x|5x|optical zoom|zeiss|bokeh)\b/i,
  video_recording: /\b(4k|8k|prores|dolby vision|log|60fps|hdr10\+|autofocus)\b/i,
  front_camera: /\b(selfie|front camera|32mp|12mp truedepth|autofocus)\b/i,
  battery: /\b(5000|5500|6000|100w|120w|24 hours|long battery|lfp|mah|fast charging|wh|kwh)\b/i,
  display: /\b(ltpo|amoled|oled|retina|120hz|144hz|nit|nits|dolby vision|hdr)\b/i,
  value: /\b(affordable|value|budget|cost[- ]effective|free tier|open[- ]source)\b/i,
  cost: /\b(affordable|low cost|efficient|budget|free tier|open[- ]source)\b/i,
  financial: /\b(roi|payback|affordable|scholarship|stipend|low fee|ctc)\b/i,
  safety: /\b(5[- ]star|ncap|bncap|airbags|adas|esc|abs|certified|iso|encryption)\b/i,
  portability: /\b(lightweight|thin|ultrabook|compact|aluminum|titanium|1\.\d\s*kg|gram)\b/i,
  reliability: /\b(reliable|durable|proven|warranty|ip68|ip69|uptime|sla|99\.9)\b/i,
  ram: /\b(\d{2,3}\s*gb\s*(?:ram|lpddr|ddr|unified))\b/i,
  storage: /\b(\d{3,4}\s*gb|\d\s*tb|nvme|ufs\s*4)\b/i,
  gpu: /\b(rtx|radeon|apple\s*m\d|neural\s*engine|tensor|cuda|vram)\b/i,
  mileage: /\b(\d{2}\s*km\/?l|\d{3}\s*km\s*range|arai|fuel efficient|lfp)\b/i,
  efficiency: /\b(efficient|low consumption|regenerative|km\/?l|km range|low power)\b/i,
  resale: /\b(resale|retained value|market demand|brand value)\b/i,
  software_updates: /\b(\d\s*years?\s*(?:os|android|software|security)|long-term support|lts)\b/i,
  connectivity_5g: /\b(5g|wi-?fi\s*7|wi-?fi\s*6e|jio|airtel)\b/i,
  placements: /\b(placement|ctc|package|recruiters|fortune\s*500|median salary)\b/i,
  growth: /\b(growth|promotion|leadership|demand|scalable career|ai|cloud)\b/i,
  salary: /\b(ctc|lpa|compensation|median pay|salary)\b/i,
  practicality: /\b(ground clearance|boot space|comfort|suspension|city commute|service network)\b/i,
  privacy: /\b(local-first|offline|end-to-end|zero-knowledge|privacy|self-host)\b/i,
  offline: /\b(offline|local|no internet|markdown files)\b/i,
  security: /\b(zero trust|soc2|iso27001|rbac|encryption|iam|compliance)\b/i,
  performance: /\b(snapdragon 8|a18|m4|m3|dimensity 9|flagship|low latency|high throughput|fast)\b/i,
  acid: /\b(acid|transactional|relational|foreign key|mvcc|postgres|postgresql|sqlite|sql)\b/i,
  write_throughput: /\b(write|writes\/sec|throughput|append|wal|wiredtiger|ingestion|bulk)\b/i,
  ingestion_architecture: /\b(ingest|ingestion|pipeline|batch|streaming|kafka|queue|connection)\b/i,
  time_series_handling: /\b(time[- ]series|timescaledb|ttl|hypertable|downsampling|bucket|telemetry)\b/i,
  query_patterns: /\b(sql|joins|jsonb|index|indexing|aggregation|pipeline|range scan)\b/i,
  storage_efficiency: /\b(compression|zstd|snappy|lz4|columnar|storage|disk|bloat)\b/i,
  replication: /\b(replication|replica set|sharding|raft|consensus|failover|patroni)\b/i,
  querying: /\b(sql|joins|jsonb|index|indexing|aggregation|full-text|analytics)\b/i,
  scaling: /\b(sharding|horizontal|distributed|replica|high-write|cluster|nosql|cassandra|mongodb)\b/i,
  schema: /\b(schemaless|document|bson|json|flexible schema|dynamic fields)\b/i,
  eligibility: /\b(eligibility|bsc|bca|graduate|50%|mathematics|degree|aicte|ugc)\b/i,
  curriculum: /\b(syllabus|curriculum|programming|algorithms|finance|management|capstone)\b/i,
  entrance_exams: /\b(nimcet|cat|xat|cmat|cuet|tancet|entrance|percentile)\b/i,
  dx: /\b(developer experience|ergonomic|documentation|typescript|ecosystem|orm|cli)\b/i,
  ecosystem: /\b(plugin|plugins|extensions|integrations|community|marketplace|npm|app store)\b/i,
  lockin: /\b(open-source|open source|mit license|markdown|self-host|portable)\b/i,
  quality: /\b(specialty|crema|barista|extraction|artisan|studio|reference)\b/i,
  ergonomics: /\b(ergonomic|lumbar|tactile|quiet|low-profile|wrist|adjustable)\b/i,
  location: /\b(metro|school|hospital|highway|it park|commute|connectivity|walkable|amenities|hub)\b/i,
  livability: /\b(spacious|ventilation|park|gated|security|water supply|power backup|quiet|family)\b/i,
  appreciation: /\b(rental yield|appreciation|resale|liquidity|flexible lease|no lock-in|developing)\b/i,
  nutrition: /\b(protein|fiber|antioxidants|vitamins|minerals|low gi|glycemic|micronutrient|omega)\b/i,
  taste: /\b(aroma|flavor|versatile|digestible|smooth|mild|crispy|authentic)\b/i,
  roi: /\b(roi|conversion|targeted|intent|high-converting|roas|ctr|qualified leads)\b/i,
  capital: /\b(low capital|bootstrap|pay-as-you-go|low overhead|minimal upfront|affordable)\b/i,
  scalability: /\b(scalable|automation|national|global|viral|retargeting|compounding)\b/i,
  yield: /\b(high yield|harvest|productivity|grade a|off-season|consistent output)\b/i,
  sustainability: /\b(organic|compost|water saving|drip|zero chemical|soil fertility|sustainable)\b/i,
  efficacy: /\b(evidence-based|clinical|proven|results|strength|endurance|sustainable)\b/i,
  time: /\b(quick|20-min|flexible|low prep|convenient|minimal cleanup)\b/i,
  opportunities: /\b(openings|demand|recruiters|diverse roles|hiring|global mobility)\b/i,
  skills: /\b(coding|management|analytics|hands-on|practical|certification|portfolio)\b/i,
  demand: /\b(growing|high demand|shortage|booming|enterprise adoption)\b/i,
  lifestyle: /\b(work-life|remote|hybrid|flexible hours|low stress|sustainable pace)\b/i,
  coverage: /\b(comprehensive|no room rent|restoration|zero sub-limit|global cover|critical illness)\b/i,
  exclusions: /\b(low waiting|transparent|pre-existing|day 1|no co-pay)\b/i,
  network: /\b(cashless|hospitals|digital claim|24x7|fast settlement)\b/i,
  returns: /\b(cagr|alpha|compounding|benchmark-beating|dividend|high yield)\b/i,
  flexibility: /\b(portable|no lock-in|instant withdrawal|liquid|customizable|modular)\b/i,
  usability: /\b(intuitive|simple|clean|minimal effort|easy cleanup|beginner friendly)\b/i,
  fit_use_case: /\b(tailored|ideal for|purpose-built|suited|designed for|effective)\b/i,
};

/**
 * Scores an option using evidence extracted from retrieved text + semantic criterion matching.
 */
function scoreFromEvidence({ optionName, criteria, combinedText, detectedPriceNumeric, budget }) {
  const lower = combinedText.toLowerCase();
  const hasRealEvidence = lower.length >= 40;
  const posHits = POSITIVE_SIGNALS.filter((s) => lower.includes(s)).length;
  const negHits = RISK_CAVEAT_SIGNALS.filter((s) => lower.includes(s)).length;
  const evidenceBonus = hasRealEvidence ? Math.min(9, posHits * 1.6) - Math.min(7, negHits * 1.5) : 0;

  const scores = {};
  for (const c of criteria) {
    let hash = 2166136261;
    const seed = `${optionName.toLowerCase()}::${c.key}`;
    for (let i = 0; i < seed.length; i++) {
      hash ^= seed.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    // Narrow neutral center (71..77) when evidence is sparse so actual retrieved specs drive the spread
    const base = (hasRealEvidence ? 70 : 71) + ((hash >>> 0) / 4294967295) * (hasRealEvidence ? 10 : 6);

    let criterionBoost = evidenceBonus * 0.45;

    const hintRegex = CRITERION_EVIDENCE_HINTS[c.key];
    if (hintRegex && hintRegex.test(combinedText)) {
      criterionBoost += 7;
    }

    // Semantic match from the criterion's own dynamic label & description against retrieved text
    if (hasRealEvidence) {
      const critTokens = `${c.label} ${c.description || ''}`
        .toLowerCase()
        .split(/[^a-z0-9]+/)
        .filter((w) => w.length >= 4);
      const tokenHits = [...new Set(critTokens)].filter((w) => lower.includes(w)).length;
      if (tokenHits > 0) {
        criterionBoost += Math.min(6, tokenHits * 1.5);
      }
    }

    if ((c.key === 'value' || c.key === 'cost' || c.key === 'financial' || c.key === 'fees') && budget && detectedPriceNumeric) {
      if (detectedPriceNumeric <= budget.amount) criterionBoost += 8;
      else criterionBoost -= Math.min(22, ((detectedPriceNumeric - budget.amount) / budget.amount) * 38);
    }

    scores[c.key] = Math.max(42, Math.min(96, Math.round(base + criterionBoost)));
  }

  return scores;
}

/**
 * Runs the autonomous AI Worker for a single unknown option.
 */
export async function runAutonomousOptionWorker({
  optionName,
  intentResult,
  criteria,
  description,
  preferences,
  budget,
  enableWebResearch = true,
  llmConfig = null,
  onLog = () => {},
}) {
  const logs = [];
  const log = (msg) => {
    const entry = `[${optionName}] ${msg}`;
    logs.push(entry);
    onLog(entry);
  };

  log(`Worker started in domain "${intentResult.domainLabel}"`);

  // 1. Live Web & Academic Knowledge Gathering (if enabled)
  let wiki = null;
  let ddg = { abstract: '', related: [] };
  let techHits = [];
  let citations = [];
  let openAlex = [];
  let crossref = [];
  let pubmed = [];

  if (enableWebResearch) {
    const live = await gatherLiveKnowledge(optionName, log);
    if (live.wiki) {
      wiki = {
        ...live.wiki,
        shortSummary: live.wiki.extract.split(/(?<=[.!?])\s+/).slice(0, 2).join(' ').slice(0, 320),
      };
    }
    if (live.ddg) ddg = live.ddg;
    techHits = live.techHits || [];
    openAlex = live.openAlex || [];
    crossref = live.crossref || [];
    pubmed = live.pubmed || [];
    citations = live.citations || [];
  } else {
    log('Live web lookup disabled; running local AI synthesis');
  }

  const combinedText = [
    wiki?.extract || '',
    ddg.abstract || '',
    ...(ddg.related || []),
    ...techHits.map((t) => `${t.title} ${t.answerSnippet || ''}`),
    ...openAlex.map((w) => `${w.title}: ${w.abstract}`),
  ]
    .filter(Boolean)
    .join('\n');

  // 2. Check Local Ollama Free AI only in auto/ollama mode (skip in pure 'autonomous' mode)
  if (!llmConfig?.apiKey && llmConfig?.provider !== 'autonomous') {
    const ollamaResult = await tryOllamaStructuredResearch({
      optionName,
      domainLabel: intentResult.domainLabel,
      description,
      preferences,
      criteria,
      contextText: combinedText,
      llmConfig,
      log,
    });
    if (ollamaResult && ollamaResult.scores) {
      const normalizedScores = {};
      for (const c of criteria) {
        const val = Number(ollamaResult.scores[c.key]);
        normalizedScores[c.key] = Number.isFinite(val) ? Math.max(0, Math.min(100, Math.round(val))) : 75;
      }
      log(`Completed via local Ollama (${ollamaResult.modelUsed})`);
      return {
        name: optionName,
        inputName: optionName,
        category: ollamaResult.category || intentResult.domainLabel,
        summary: ollamaResult.summary || wiki?.shortSummary || `${optionName} analyzed via local AI.`,
        priceEstimate: ollamaResult.priceEstimate || 'Unavailable (verify official listing)',
        priceNumeric: null,
        userRating: Number.isFinite(Number(ollamaResult.userRating)) ? Number(ollamaResult.userRating) : null,
        reviewCount: `Local AI (${ollamaResult.modelUsed})${wiki ? ' + Web Citations' : ''}`,
        specs: ollamaResult.specs || {},
        scores: normalizedScores,
        pros: ollamaResult.pros || [],
        cons: ollamaResult.cons || [],
        risks: ollamaResult.risks || [],
        benefits: ollamaResult.benefits || [],
        bestFor: ollamaResult.bestFor || 'General evaluation',
        wikiReference: wiki ? { title: wiki.title, url: wiki.url } : null,
        citations,
        evidenceStatus: citations.length > 0 ? 'live_evidence' : 'estimated_heuristic',
        missingInformation: ollamaResult.priceEstimate ? [] : ['Verified retail pricing unavailable'],
        lastVerified: new Date().toISOString().slice(0, 10),
        dataSource: `Local AI Worker (${ollamaResult.modelUsed})${citations.length ? ' + Citations' : ''}`,
        confidence: citations.length > 0 ? 0.85 : 0.72,
        workerLogs: logs,
      };
    }
  }

  // 3. Extract factual specs & pricing via built-in NLP worker
  const { specs: extractedSpecs, detectedPrice, detectedPriceNumeric } = extractStructuredFactsFromText(
    combinedText,
    intentResult.domain,
    intentResult
  );

  if (Object.keys(extractedSpecs).length > 0) {
    log(`Extracted ${Object.keys(extractedSpecs).length} technical attributes from live sources`);
  }

  const scores = scoreFromEvidence({
    optionName,
    criteria,
    combinedText,
    detectedPriceNumeric,
    budget,
  });

  const sortedCriteria = [...criteria].sort((a, b) => (scores[b.key] || 0) - (scores[a.key] || 0));
  const top1 = sortedCriteria[0];
  const top2 = sortedCriteria[1] || top1;
  const bottom = sortedCriteria[sortedCriteria.length - 1];

  const missingInformation = [];
  if (!detectedPrice) {
    missingInformation.push('Verified current market price was not found in retrieved sources.');
  }
  if (Object.keys(extractedSpecs).length === 0) {
    missingInformation.push('Official technical specification sheet could not be retrieved automatically.');
  }
  if (citations.length === 0) {
    missingInformation.push('No external web or academic citation returned; heuristic domain estimates applied.');
  }

  const targetFitNote =
    intentResult.subDomain === 'real_estate'
      ? `Location/cost fit for "${description ? description.slice(0, 56) : 'housing & commute'}"`
      : intentResult.domain === 'education'
      ? `Best aligned when prioritizing ${top1.label}`
      : intentResult.subDomain === 'home_appliances'
      ? `Suited for households prioritizing ${top1.label}`
      : intentResult.subDomain === 'food_diet'
      ? `Best choice when ${top1.label} drives your daily diet`
      : intentResult.subDomain === 'business_marketing'
      ? `Stronger channel fit for ${top1.label}`
      : intentResult.subDomain === 'agriculture'
      ? `Recommended approach for ${top1.label}`
      : `Tailored when ${top1.label} is top priority`;

  const fallbackSpecs = {
    ...extractedSpecs,
    'Primary Advantage (Evaluated)': `${top1.label} (${scores[top1.key]}/100)`,
    'Key Trade-Off (Evaluated)': `${bottom.label} (${scores[bottom.key]}/100)`,
    'Best Fit Context': targetFitNote,
  };

  const summary =
    wiki?.shortSummary ||
    ddg.abstract ||
    openAlex[0]?.abstract?.slice(0, 260) ||
    `${optionName} evaluated within ${intentResult.domainLabel} across ${criteria.length} criteria (live official spec sheet unavailable — treat scores as heuristic baseline).`;

  const hasVerifiedData = Boolean(wiki || ddg.abstract || openAlex.length || crossref.length || pubmed.length);
  const rating = hasVerifiedData
    ? Number((4.0 + ((scores[top1.key] - 65) / 35) * 0.8).toFixed(1))
    : null;
  const techPro = techHits[0]?.title ? `Community discussion: ${techHits[0].title}` : null;

  const pros = [
    `Strongest evaluated dimension: ${top1.label} (${scores[top1.key]}/100) and ${top2.label} (${scores[top2.key]}/100)`,
    ...(techPro ? [techPro] : []),
    wiki ? `Reference overview retrieved (${wiki.title})` : `Evaluated against ${intentResult.intentLabel}`,
  ];

  const cons = [
    `Relative trade-off area: ${bottom.label} (${scores[bottom.key]}/100)`,
    detectedPriceNumeric && budget && detectedPriceNumeric > budget.amount
      ? `Detected price (${detectedPrice}) exceeds stated budget (${budget.raw})`
      : 'Verify official variant specs and regional pricing directly before purchase',
  ];

  const risks = [
    `Trade-offs in ${bottom.label} may impact real-world fit if weighted heavily`,
    hasVerifiedData
      ? 'Public reference summaries may not reflect latest regional model/price revisions'
      : 'No live source returned — scoring uses heuristic baseline until official specs or LLM are connected',
  ];

  const benefits = [
    `Delivers strong utility when ${top1.label} is prioritized`,
    Object.keys(extractedSpecs).length > 0
      ? `Specs extracted from retrieved text (${Object.keys(extractedSpecs).slice(0, 3).join(', ')})`
      : `Structured multi-criteria comparison baseline`,
  ];

  const sourceParts = [];
  if (pubmed.length > 0) sourceParts.push('PubMed');
  if (openAlex.length > 0) sourceParts.push('OpenAlex');
  if (crossref.length > 0) sourceParts.push('Crossref');
  if (wiki) sourceParts.push('Wikipedia');
  if (ddg.abstract) sourceParts.push('DuckDuckGo');
  if (techHits.length > 0) sourceParts.push('Community');

  const dataSource =
    sourceParts.length > 0
      ? `AI Worker (${sourceParts.join(' + ')})`
      : 'AI Worker (Heuristic Estimate — Unverified)';

  log(`Completed research via ${dataSource}`);

  return {
    name: optionName,
    inputName: optionName,
    category: intentResult.domainLabel,
    summary,
    priceEstimate: detectedPrice || 'Unavailable (verify official listing)',
    priceNumeric: detectedPriceNumeric,
    userRating: rating,
    reviewCount: sourceParts.length > 0 ? `${sourceParts.join(' + ')} + AI Worker` : 'Unverified heuristic baseline',
    specs: fallbackSpecs,
    scores,
    pros,
    cons,
    risks,
    benefits,
    bestFor: `Buyers/users prioritizing ${top1.label} and ${top2.label}`,
    wikiReference: wiki ? { title: wiki.title, url: wiki.url } : null,
    citations,
    evidenceStatus: hasVerifiedData ? 'live_evidence' : 'estimated_heuristic',
    missingInformation,
    lastVerified: hasVerifiedData ? new Date().toISOString().slice(0, 10) : null,
    dataSource,
    confidence: sourceParts.length >= 2 ? 0.84 : sourceParts.length === 1 ? 0.76 : 0.58,
    workerLogs: logs,
  };
}

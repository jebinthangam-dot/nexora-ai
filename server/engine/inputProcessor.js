/**
 * Stage 2: Input Processing Module (matches Nexora AI Block Diagram)
 * - Text Cleaning
 * - Tokenization
 * - Entity Extraction (alternatives, budget constraints, numeric targets, priority signals)
 */

const STOP_WORDS = new Set([
  'a', 'an', 'the', 'and', 'or', 'but', 'if', 'then', 'else', 'when', 'at', 'by',
  'for', 'with', 'about', 'against', 'between', 'into', 'through', 'during',
  'before', 'after', 'to', 'from', 'in', 'out', 'on', 'off', 'over', 'under',
  'is', 'are', 'was', 'were', 'be', 'been', 'being', 'have', 'has', 'had',
  'do', 'does', 'did', 'will', 'would', 'should', 'could', 'can', 'may', 'might',
  'i', 'me', 'my', 'we', 'our', 'you', 'your', 'it', 'its', 'they', 'their',
  'which', 'who', 'whom', 'this', 'that', 'these', 'those', 'want', 'need', 'looking',
  'compare', 'comparison', 'between', 'better', 'best', 'choose', 'choosing', 'option', 'options'
]);

/**
 * Normalizes whitespace, strips control characters, and preserves semantic punctuation.
 * @param {string} rawText
 * @returns {string}
 */
export function cleanText(rawText = '') {
  if (typeof rawText !== 'string') return '';
  return rawText
    .replace(/[\u0000-\u001F\u007F]+/g, ' ')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Produces raw tokens and filtered meaningful tokens.
 * @param {string} cleanedText
 * @returns {{ allTokens: string[], meaningfulTokens: string[] }}
 */
export function tokenizeText(cleanedText) {
  if (!cleanedText) {
    return { allTokens: [], meaningfulTokens: [] };
  }
  const allTokens = cleanedText
    .toLowerCase()
    .split(/[^a-z0-9$€£₹.%+-]+/i)
    .filter(Boolean);

  const meaningfulTokens = allTokens.filter(
    (token) => token.length > 1 && !STOP_WORDS.has(token)
  );

  return { allTokens, meaningfulTokens };
}

/**
 * Extracts numeric constraints (budget, ratings, storage, battery, etc.) and candidate entities.
 * @param {object} params
 * @param {string} params.description
 * @param {string[]} params.alternatives
 * @param {string} params.preferences
 * @returns {object}
 */
export function extractEntities({ description = '', alternatives = [], preferences = '' }) {
  const combined = `${description} ${preferences}`.trim();

  // Extract budget/price ceiling in INR (₹ / Rs / Lakh / Crore) or other currencies
  const lakhCroreMatch = combined.match(
    /(?:under|below|max|budget|around|within|upto|up\s+to|<|<=)?\s*(?:₹|rs\.?|inr)?\s*(\d+(?:\.\d+)?)\s*(lakhs?|lacs?|l\b|crores?|cr\b)/i
  );

  const budgetMatch =
    combined.match(/(?:under|below|max|budget|around|within|upto|up\s+to|<|<=)\s*(₹|rs\.?|inr|[$€£])?\s*(\d[\d,]*(?:\.\d+)?)\s*(k)?/i) ||
    combined.match(/(₹|rs\.?|inr|[$€£])\s*(\d[\d,]*(?:\.\d+)?)\s*(k)?/i);

  let budget = null;
  if (lakhCroreMatch) {
    const rawNum = parseFloat(lakhCroreMatch[1]);
    const unit = lakhCroreMatch[2].toLowerCase();
    const multiplier = unit.startsWith('c') ? 10000000 : 100000;
    if (!Number.isNaN(rawNum) && rawNum > 0) {
      budget = {
        amount: Math.round(rawNum * multiplier),
        currency: '₹',
        raw: lakhCroreMatch[0].trim(),
      };
    }
  } else if (budgetMatch) {
    const rawCurr = (budgetMatch[1] || '₹').toLowerCase();
    const currency = rawCurr.startsWith('rs') || rawCurr === 'inr' || rawCurr === '₹' ? '₹' : budgetMatch[1];
    const rawNum = parseFloat(budgetMatch[2].replace(/,/g, ''));
    const multiplier = budgetMatch[3] ? 1000 : 1;
    if (!Number.isNaN(rawNum) && rawNum > 0) {
      budget = {
        amount: Math.round(rawNum * multiplier),
        currency,
        raw: budgetMatch[0].trim(),
      };
    }
  }

  // Extract alternatives if user passed a "X vs Y" string in description and fewer than 2 explicit alternatives
  let resolvedAlternatives = alternatives
    .map((alt) => cleanText(alt))
    .filter(Boolean);

  if (resolvedAlternatives.length < 2 && description) {
    const hasExplicitVs = /\s+(?:vs\.?|versus|compared\s+to)\s+/i.test(description);
    const hasChoiceOr =
      !hasExplicitVs &&
      /\s+or\s+/i.test(description) &&
      !/^(?:what|who|where|when|why|how|explain|define|tell\s+me)\b/i.test(description.trim()) &&
      !/\b(?:for|with|in|on|about|best|top)\b[^?]*\s+or\s+/i.test(description);

    const splitPattern = hasExplicitVs
      ? /\s+(?:vs\.?|versus|compared\s+to)\s+/i
      : hasChoiceOr
      ? /\s+or\s+/i
      : null;

    if (splitPattern) {
      const vsSplit = description
        .split(splitPattern)
        .map((part) =>
          cleanText(
            part
              .replace(/^(?:compare|between|choosing\s+between|decide\s+between|should\s+i\s+(?:choose|pick|buy|use|learn)|which\s+is\s+better[:,]?\s*)\s+/i, '')
              .replace(/\s+(?:under|below|around|within|for|with|because|since|to\s+see|better|best)\b.*$/i, '')
              .replace(/[?!.]+$/, '')
          )
        )
        .filter((part) => part.length >= 2 && part.length <= 60 && (!hasChoiceOr || part.split(/\s+/).length <= 5));

      if (vsSplit.length >= 2) {
        for (const candidate of vsSplit) {
          if (!resolvedAlternatives.some((a) => a.toLowerCase() === candidate.toLowerCase())) {
            resolvedAlternatives.push(candidate);
          }
        }
      }
    }
  }

  // Deduplicate preserving order
  const seen = new Set();
  resolvedAlternatives = resolvedAlternatives.filter((alt) => {
    const key = alt.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  // Extract negation/avoidance phrases (e.g., "avoid bloatware", "no subscription")
  const constraints = [];
  const avoidMatches = combined.matchAll(/(?:avoid|no|without|hate|dislike|not)\s+([a-z0-9\s-]{2,30})/gi);
  for (const match of avoidMatches) {
    const phrase = cleanText(match[1]).split(/[.,;!?]/)[0]?.trim();
    if (phrase) constraints.push(phrase);
  }

  // Extract explicit use-case / context phrases (e.g., "for high-write IoT telemetry", "for coding and travel")
  const useCasePhrases = [];
  const forMatches = combined.matchAll(/\b(?:for|during|in|built for|used for)\s+([a-z0-9\s,&/+_-]{3,55})/gi);
  for (const match of forMatches) {
    const clause = cleanText(match[1])
      .split(/\b(?:under|below|with|without|avoid|while|and\s+my)\b|[.;!?]/i)[0]
      ?.trim();
    if (clause && clause.length >= 3) useCasePhrases.push(clause);
  }

  return {
    alternatives: resolvedAlternatives,
    budget,
    constraints: [...new Set(constraints)].slice(0, 6),
    useCasePhrases: [...new Set(useCasePhrases)].slice(0, 4),
  };
}

/**
 * Full Input Processing pipeline stage.
 */
export function processInput(rawInput) {
  const cleanedDescription = cleanText(rawInput.description || '');
  const cleanedPreferences = cleanText(rawInput.preferences || '');
  const combinedCleaned = cleanText(`${cleanedDescription} ${cleanedPreferences}`);

  const { allTokens, meaningfulTokens } = tokenizeText(combinedCleaned);
  const entities = extractEntities({
    description: cleanedDescription,
    alternatives: rawInput.alternatives || [],
    preferences: cleanedPreferences,
  });

  return {
    cleanedDescription,
    cleanedPreferences,
    tokens: {
      totalCount: allTokens.length,
      meaningfulCount: meaningfulTokens.length,
      sample: meaningfulTokens.slice(0, 24),
      meaningfulTokens,
    },
    entities,
  };
}

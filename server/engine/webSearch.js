/**
 * Clean Multi-Source Knowledge & Web Search Module
 * Uses verified, fast, spam-free JSON APIs:
 * 1. Wikipedia Search + Relevance-Ordered Multi-Page Extracts API
 * 2. DuckDuckGo Instant Answer JSON API
 * 3. HackerNews Algolia & StackOverflow JSON APIs (for coding, software & cloud queries)
 */

const FETCH_HEADERS = {
  'User-Agent': 'NexoraAI/1.2 (https://localhost; DecisionSupportEngine)',
  Accept: 'application/json',
};

const SEARCH_CACHE = new Map();
const SEARCH_CACHE_TTL_MS = 5 * 60 * 1000;

function getCachedSearch(key) {
  const entry = SEARCH_CACHE.get(key);
  if (!entry) return null;
  if (Date.now() - entry.ts > SEARCH_CACHE_TTL_MS) {
    SEARCH_CACHE.delete(key);
    return null;
  }
  return entry.value;
}

function setCachedSearch(key, value) {
  if (SEARCH_CACHE.size >= 100) {
    const oldest = SEARCH_CACHE.keys().next().value;
    if (oldest) SEARCH_CACHE.delete(oldest);
  }
  SEARCH_CACHE.set(key, { value, ts: Date.now() });
}

export function clearWebSearchCache() {
  SEARCH_CACHE.clear();
}

/**
 * Bounded retry helper for transient network errors, 429s, and 5xx responses.
 */
async function fetchWithRetry(url, options = {}, { retries = 1, timeoutMs = 3200 } = {}) {
  let lastErr = null;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, {
        ...options,
        headers: { ...FETCH_HEADERS, ...(options.headers || {}) },
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (res.ok) return res;
      // Only retry explicit transient HTTP statuses (429 / 5xx)
      const status = Number(res.status || 0);
      if (status !== 429 && (status < 500 || status >= 600)) {
        return res;
      }
      lastErr = new Error(`HTTP ${status}`);
    } catch (err) {
      lastErr = err;
    }
    if (attempt < retries) {
      await new Promise((r) => setTimeout(r, 80 * (attempt + 1)));
    }
  }
  if (lastErr) throw lastErr;
  return { ok: false };
}

const QUERY_STOP_WORDS = new Set([
  'what', 'who', 'where', 'when', 'why', 'how', 'which', 'is', 'are', 'was', 'were',
  'do', 'does', 'did', 'can', 'could', 'would', 'should', 'will', 'the', 'a', 'an',
  'of', 'in', 'on', 'at', 'to', 'for', 'from', 'with', 'about', 'between', 'and', 'or',
  'explain', 'define', 'tell', 'me', 'give', 'show', 'simply', 'simple', 'terms',
  'meaning', 'definition', 'overview', 'details', 'please', 'india', 'indian',
]);

/**
 * Strips conversational question prefixes/suffixes so search APIs get the core topic.
 */
export function cleanSearchQuery(rawQuery = '') {
  let cleaned = String(rawQuery || '')
    .trim()
    .replace(/[?!.]+$/g, '')
    .replace(
      /^(?:can you\s+|please\s+)?(?:tell me about|explain(?:\s+about)?|define|what\s+is(?:\s+the)?|what\s+are(?:\s+the)?|who\s+is(?:\s+the)?|who\s+was(?:\s+the)?|where\s+is(?:\s+the)?|when\s+was(?:\s+the)?|why\s+is(?:\s+the)?|how\s+does|how\s+do|how\s+to|meaning\s+of|overview\s+of|details\s+about)\s+/i,
      ''
    )
    .replace(/\s+(?:in\s+simple\s+terms|in\s+short|simply|work|works)$/i, '')
    .trim();

  if (cleaned.length < 2) {
    cleaned = String(rawQuery || '').trim();
  }
  return cleaned;
}

/**
 * Parses factual question intent (e.g. "who is ceo of google" -> type: 'ceo', targetEntity: 'google')
 * so search can target the right entity and extract the exact asked fact.
 */
export function parseQuestionIntent(rawQuery = '') {
  const q = String(rawQuery || '').trim().replace(/[?!.]+$/g, '');
  const lower = q.toLowerCase();

  // Pattern: "<attr> of <entity>"
  const patterns = [
    {
      regex: /^(?:who\s+(?:is|was)\s+(?:the\s+)?)?(?:current\s+)?(?:ceo|chief\s+executive(?:\s+officer)?)\s+(?:of|for|at)\s+(.+)$/i,
      type: 'ceo',
      label: 'CEO',
      keywords: ['ceo', 'chief executive', 'chief executive officer', 'executive'],
    },
    {
      regex: /^(?:who\s+(?:is|are|was|were)\s+(?:the\s+)?)?(?:founder|founders|co-founder|creator|inventor|designer)\s+(?:of)\s+(.+)$/i,
      type: 'founder',
      label: 'Founder / Creator',
      keywords: ['founded', 'founder', 'founders', 'created', 'creator', 'invented', 'designed'],
    },
    {
      regex: /^who\s+(?:founded|created|invented|started|built|designed|developed)\s+(?:the\s+)?(.+)$/i,
      type: 'founder',
      label: 'Founder / Creator',
      keywords: ['founded', 'founder', 'founders', 'created', 'creator', 'invented', 'designed'],
    },
    {
      regex: /^(?:what\s+is\s+(?:the\s+)?)?(?:capital(?:\s+city)?)\s+(?:of)\s+(.+)$/i,
      type: 'capital',
      label: 'Capital',
      keywords: ['capital', 'capital city'],
    },
    {
      regex: /^(?:where\s+(?:is|are)\s+(?:the\s+)?|what\s+is\s+(?:the\s+)?)?(?:headquarters|hq|head\s+office)\s+(?:of)\s+(.+)$/i,
      type: 'headquarters',
      label: 'Headquarters',
      keywords: ['headquarters', 'headquartered', 'based in', 'located in'],
    },
    {
      regex: /^where\s+is\s+(.+?)\s+(?:headquartered|located|based)$/i,
      type: 'headquarters',
      label: 'Headquarters / Location',
      keywords: ['headquarters', 'headquartered', 'based in', 'located in'],
    },
    {
      regex: /^when\s+(?:was|were|did)\s+(.+?)\s+(?:founded|established|started|created|launched|released|invented|born)$/i,
      type: 'founded_date',
      label: 'Founded / Released Date',
      keywords: ['founded', 'established', 'launched', 'released', 'created', 'born'],
    },
    {
      regex: /^(?:who\s+(?:is|was)\s+(?:the\s+)?)?(?:current\s+)?(president|prime\s+minister|pm|chairman|chairperson|director|governor|king|queen|cm|chief\s+minister)\s+(?:of)\s+(.+)$/i,
      type: 'leader',
      label: 'Leader',
      keywords: ['president', 'prime minister', 'chairman', 'chairperson', 'director', 'minister'],
      hasRoleGroup: true,
    },
    {
      regex: /^(?:what\s+is\s+(?:the\s+)?)?(?:currency)\s+(?:of)\s+(.+)$/i,
      type: 'currency',
      label: 'Currency',
      keywords: ['currency'],
    },
    {
      regex: /^(?:what\s+is\s+(?:the\s+)?)?(?:population)\s+(?:of)\s+(.+)$/i,
      type: 'population',
      label: 'Population',
      keywords: ['population', 'million', 'billion', 'inhabitants'],
    },
    {
      regex: /^(?:who\s+(?:wrote|authored)\s+(?:the\s+)?|(?:who\s+is\s+(?:the\s+)?)?author\s+of\s+)(.+)$/i,
      type: 'author',
      label: 'Author',
      keywords: ['written by', 'author', 'novel', 'book'],
    },
    {
      regex: /^(?:what\s+(?:is\s+(?:the\s+)?)?full\s+form\s+of|what\s+does\s+.+?\s+stand\s+for)\s*(.*)$/i,
      type: 'full_form',
      label: 'Full Form',
      keywords: ['stands for', 'acronym', 'abbreviation'],
      isFullForm: true,
    },
  ];

  for (const p of patterns) {
    const m = q.match(p.regex);
    if (m) {
      if (p.isFullForm) {
        const standMatch = q.match(/what\s+does\s+(.+?)\s+stand\s+for/i);
        const entity = (standMatch ? standMatch[1] : m[1] || '').trim();
        if (entity.length >= 2) {
          return {
            type: p.type,
            label: p.label,
            targetEntity: entity,
            keywords: p.keywords,
          };
        }
      } else if (p.hasRoleGroup) {
        const rawRole = m[1].trim().toLowerCase();
        const roleHint =
          rawRole === 'cm' ? 'chief minister' : rawRole === 'pm' ? 'prime minister' : rawRole;
        const entity = m[2].trim();
        const roleLabel = roleHint.replace(/\b\w/g, (c) => c.toUpperCase());
        return {
          type: 'leader',
          roleHint,
          label: roleLabel,
          targetEntity: entity,
          keywords: [roleHint, rawRole, ...p.keywords],
        };
      } else {
        const entity = m[1].trim();
        if (entity.length >= 2) {
          return {
            type: p.type,
            label: p.label,
            targetEntity: entity,
            keywords: p.keywords,
          };
        }
      }
    }
  }

  // Handle "<entity> ceo" / "<entity> founder" / "<entity> capital"
  const suffixAttr = lower.match(/^(.+?)\s+(ceo|founder|founders|capital|headquarters|population|currency)$/);
  if (suffixAttr && suffixAttr[1].trim().length >= 2) {
    const attr = suffixAttr[2];
    const map = {
      ceo: { type: 'ceo', label: 'CEO', keywords: ['ceo', 'chief executive'] },
      founder: { type: 'founder', label: 'Founder', keywords: ['founded', 'founder'] },
      founders: { type: 'founder', label: 'Founders', keywords: ['founded', 'founder', 'founders'] },
      capital: { type: 'capital', label: 'Capital', keywords: ['capital'] },
      headquarters: { type: 'headquarters', label: 'Headquarters', keywords: ['headquarters', 'headquartered'] },
      population: { type: 'population', label: 'Population', keywords: ['population'] },
      currency: { type: 'currency', label: 'Currency', keywords: ['currency'] },
    };
    return {
      ...map[attr],
      targetEntity: suffixAttr[1].trim(),
    };
  }

  return {
    type: 'general',
    label: null,
    targetEntity: cleanSearchQuery(rawQuery),
    keywords: getCoreTokens(cleanSearchQuery(rawQuery)),
  };
}

function cleanWikitextValue(rawVal = '') {
  let text = String(rawVal || '');
  // Remove <ref>...</ref> and self-closing <ref .../>
  text = text.replace(/<ref[^>]*>[\s\S]*?<\/ref>/gi, ' ').replace(/<ref[^>]*\/>/gi, ' ');
  // Remove HTML comments & tags
  text = text.replace(/<!--[\s\S]*?-->/g, ' ').replace(/<br\s*\/?>/gi, ', ').replace(/<[^>]+>/g, ' ');
  // Convert [[Link|Display]] -> Display, [[Link]] -> Link
  text = text.replace(/\[\[(?:[^\]|]*\|)?([^\]]+)\]\]/g, '$1');
  // Extract readable content from common list templates {{plainlist|...}}, {{ubl|...}}, {{hlist|...}}
  text = text.replace(/\{\{\s*(?:plainlist|ubl|unbulleted list|flatlist|hlist|nowrap|small)\s*\|/gi, ' ');
  // Clean date templates like {{Start date and age|1998|9|4}}
  text = text.replace(/\{\{\s*(?:start date(?: and age)?|birth date(?: and age)?)\s*\|([^}]+)\}\}/gi, (_m, args) => {
    const parts = args.split('|').map((s) => s.trim()).filter((s) => /^\d+$/.test(s));
    if (parts.length >= 3) {
      const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
      if (!Number.isNaN(d.getTime())) {
        return d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
      }
    }
    return parts.join('-');
  });
  // Remove remaining simple templates
  text = text.replace(/\{\{[^{}]*\}\}/g, ' ').replace(/\}\}/g, ' ').replace(/\{\{/g, ' ');
  // Strip wiki list bullets & quotes
  text = text.replace(/^\s*\*\s*/gm, ', ').replace(/'''?/g, '');
  return text.replace(/\s+/g, ' ').replace(/^[\s,;]+|[\s,;]+$/g, '').replace(/\s*,\s*,+/g, ', ').trim();
}

/**
 * Extracts structured infobox fields from Wikipedia section-0 wikitext.
 */
export function extractFactFromInfobox(wikitext = '', qIntent = { type: 'general' }) {
  if (!wikitext || !qIntent || qIntent.type === 'general') return null;

  // Parse top-level | key = value pairs in infobox
  const fields = new Map();
  const lines = wikitext.split('\n');
  let currentKey = null;
  let currentVal = [];

  for (const line of lines) {
    const fieldMatch = line.match(/^\|\s*([a-zA-Z0-9_ -]+?)\s*=\s*(.*)$/);
    if (fieldMatch) {
      if (currentKey) {
        fields.set(currentKey, currentVal.join('\n').trim());
      }
      currentKey = fieldMatch[1].trim().toLowerCase().replace(/\s+/g, '_');
      currentVal = [fieldMatch[2]];
    } else if (currentKey) {
      if (/^\}\}\s*$/.test(line) && currentVal.join('').split('{{').length <= currentVal.join('').split('}}').length) {
        fields.set(currentKey, currentVal.join('\n').trim());
        currentKey = null;
        currentVal = [];
      } else {
        currentVal.push(line);
      }
    }
  }
  if (currentKey) {
    fields.set(currentKey, currentVal.join('\n').trim());
  }

  const getClean = (keys) => {
    for (const k of keys) {
      if (fields.has(k) && fields.get(k)) {
        const cleaned = cleanWikitextValue(fields.get(k));
        if (cleaned) return cleaned;
      }
    }
    return null;
  };

  if (qIntent.type === 'ceo') {
    const directCeo = getClean(['ceo', 'chief_executive']);
    if (directCeo) return { label: 'CEO', value: directCeo, source: 'Wikipedia Infobox' };

    const keyPeopleRaw = fields.get('key_people') || fields.get('leader_name') || '';
    if (keyPeopleRaw) {
      const cleanedPeople = cleanWikitextValue(keyPeopleRaw);
      // Match "Sundar Pichai (CEO)" or "Sundar Pichai, Chief Executive Officer"
      const ceoMatch = cleanedPeople.match(/([A-Z][A-Za-z.\s'-]{2,45}?)\s*\((?:[^)]*\b(?:CEO|Chief Executive Officer)\b[^)]*)\)/i);
      if (ceoMatch) {
        return { label: 'CEO', value: ceoMatch[1].trim(), source: 'Wikipedia Infobox' };
      }
    }
  }

  if (qIntent.type === 'founder') {
    const val = getClean(['founders', 'founder', 'creator', 'creators', 'designer', 'developer']);
    if (val) return { label: qIntent.label, value: val, source: 'Wikipedia Infobox' };
  }

  if (qIntent.type === 'capital') {
    const val = getClean(['capital']);
    if (val) return { label: 'Capital', value: val, source: 'Wikipedia Infobox' };
  }

  if (qIntent.type === 'headquarters') {
    const city = getClean(['hq_location_city', 'headquarters', 'hq_location', 'location_city', 'location']);
    const country = getClean(['hq_location_country', 'location_country']);
    if (city) {
      const combined = country && !city.toLowerCase().includes(country.toLowerCase()) ? `${city}, ${country}` : city;
      return { label: 'Headquarters', value: combined, source: 'Wikipedia Infobox' };
    }
  }

  if (qIntent.type === 'founded_date') {
    const val = getClean(['founded', 'established', 'inception', 'released', 'launch_date', 'first_release_date', 'birth_date']);
    if (val) return { label: qIntent.label, value: val, source: 'Wikipedia Infobox' };
  }

  if (qIntent.type === 'currency') {
    const val = getClean(['currency']);
    if (val) return { label: 'Currency', value: val, source: 'Wikipedia Infobox' };
  }

  if (qIntent.type === 'population') {
    const val = getClean(['population_estimate', 'population_census', 'population']);
    if (val) return { label: 'Population', value: val, source: 'Wikipedia Infobox' };
  }

  if (qIntent.type === 'author') {
    const val = getClean(['author', 'authors', 'writer', 'writers']);
    if (val) return { label: 'Author', value: val, source: 'Wikipedia Infobox' };
  }

  if (qIntent.type === 'leader') {
    if (qIntent.roleHint) {
      for (let i = 1; i <= 5; i++) {
        const titleVal = cleanWikitextValue(fields.get(`leader_title${i}`) || '');
        const nameVal = cleanWikitextValue(fields.get(`leader_name${i}`) || '');
        if (titleVal && nameVal && titleVal.toLowerCase().includes(qIntent.roleHint)) {
          return { label: titleVal, value: nameVal, source: 'Wikipedia Infobox' };
        }
      }
      const directRole = getClean([qIntent.roleHint.replace(/\s+/g, '_'), 'leader_name', 'leader_name1']);
      if (directRole) return { label: qIntent.label, value: directRole, source: 'Wikipedia Infobox' };
    }
  }

  return null;
}

const WIKIDATA_PROP_MAP = {
  ceo: ['P169'],
  founder: ['P112', 'P170', 'P61'],
  capital: ['P36'],
  headquarters: ['P159'],
  founded_date: ['P571', 'P577'],
  currency: ['P38'],
  population: ['P1082'],
  author: ['P50'],
};

/**
 * Fetches structured claim value from Wikidata using a Wikipedia page's Q-ID (e.g. Q95 for Google).
 */
export async function fetchWikidataFact(wikibaseItem, qIntent) {
  if (!wikibaseItem || !qIntent || qIntent.type === 'general' || qIntent.type === 'full_form') {
    return null;
  }

  let propIds = WIKIDATA_PROP_MAP[qIntent.type];
  if (qIntent.type === 'leader') {
    propIds = qIntent.roleHint?.includes('prime minister') ? ['P6', 'P35'] : ['P35', 'P6'];
  }
  if (!propIds?.length) return null;

  try {
    const url = `https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${encodeURIComponent(
      wikibaseItem
    )}&props=claims&format=json`;
    const res = await fetch(url, { headers: FETCH_HEADERS, signal: AbortSignal.timeout(2500) });
    if (!res.ok) return null;
    const json = await res.json();
    const claims = json?.entities?.[wikibaseItem]?.claims;
    if (!claims) return null;

    for (const pid of propIds) {
      const list = claims[pid];
      if (!Array.isArray(list) || list.length === 0) continue;

      // Prefer current claims (no P582 end-time qualifier) and preferred rank
      const activeClaims = list.filter((c) => !c.qualifiers?.P582 && c.rank !== 'deprecated');
      const candidates = activeClaims.length > 0 ? activeClaims : list.filter((c) => c.rank !== 'deprecated');
      const chosen =
        candidates.find((c) => c.rank === 'preferred') || candidates[candidates.length - 1];
      const dv = chosen?.mainsnak?.datavalue;
      if (!dv) continue;

      if (dv.type === 'wikibase-entityid' && dv.value?.id) {
        const labelUrl = `https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${encodeURIComponent(
          dv.value.id
        )}&props=labels&languages=en&format=json`;
        const lr = await fetch(labelUrl, { headers: FETCH_HEADERS, signal: AbortSignal.timeout(2200) });
        if (lr.ok) {
          const lj = await lr.json();
          const labelVal = lj?.entities?.[dv.value.id]?.labels?.en?.value;
          if (labelVal) {
            return { label: qIntent.label, value: labelVal, source: 'Wikidata' };
          }
        }
      } else if (dv.type === 'time' && dv.value?.time) {
        const isoMatch = dv.value.time.match(/^\+?(\d{4})-(\d{2})-(\d{2})/);
        if (isoMatch) {
          const [, y, m, d] = isoMatch;
          if (m === '00' || d === '00') {
            return { label: qIntent.label, value: y, source: 'Wikidata' };
          }
          const dt = new Date(Number(y), Number(m) - 1, Number(d));
          return {
            label: qIntent.label,
            value: dt.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }),
            source: 'Wikidata',
          };
        }
      } else if (dv.type === 'quantity' && dv.value?.amount) {
        const num = Number(dv.value.amount.replace(/^\+/, ''));
        if (Number.isFinite(num)) {
          return { label: qIntent.label, value: num.toLocaleString('en-US'), source: 'Wikidata' };
        }
      } else if (dv.type === 'string' && dv.value) {
        return { label: qIntent.label, value: String(dv.value), source: 'Wikidata' };
      }
    }
  } catch {
    return null;
  }
  return null;
}

function getCoreTokens(text) {
  return String(text || '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => (t.length > 1 || /^\d+$/.test(t)) && !QUERY_STOP_WORDS.has(t));
}

function scoreWikiHitRelevance(hit, coreTokens, cleanedQuery) {
  const titleLower = String(hit.title || '').toLowerCase();
  const snippetLower = String(hit.snippet || '')
    .replace(/<[^>]+>/g, ' ')
    .toLowerCase();

  // Penalize disambiguation / list pages heavily
  if (/\(disambiguation\)$/i.test(titleLower)) return -10;

  const qLower = cleanedQuery.toLowerCase();
  if (titleLower === qLower) return 100;
  if (titleLower.includes(qLower) || qLower.includes(titleLower)) return 60;

  if (coreTokens.length === 0) return 1;

  let titleMatches = 0;
  let snippetMatches = 0;
  for (const tok of coreTokens) {
    if (titleLower.includes(tok)) titleMatches += 1;
    else if (snippetLower.includes(tok)) snippetMatches += 1;
  }

  return titleMatches * 10 + snippetMatches * 3;
}

async function runWikiSearch(searchTerm) {
  const searchUrl = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
    searchTerm
  )}&srlimit=5&format=json`;
  const sr = await fetch(searchUrl, { headers: FETCH_HEADERS, signal: AbortSignal.timeout(3500) });
  if (!sr.ok) return [];
  const sj = await sr.json();
  return sj?.query?.search || [];
}

async function fetchWikiSinglePage(title, { includeInfobox = true } = {}) {
  const props = includeInfobox
    ? 'extracts|info|pageprops|revisions&inprop=url&explaintext=1&exchars=6000&rvprop=content&rvslots=main&rvsection=0'
    : 'extracts|info&inprop=url&exintro=1&explaintext=1&exchars=900';

  const extUrl = `https://en.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(
    title
  )}&redirects=1&prop=${props}&format=json`;
  const er = await fetch(extUrl, { headers: FETCH_HEADERS, signal: AbortSignal.timeout(4000) });
  if (!er.ok) return null;
  const ej = await er.json();

  const pagesArr = Object.values(ej?.query?.pages || {}).filter(
    (p) => p && p.extract && p.missing === undefined && !/^may refer to:/i.test(p.extract.trim())
  );
  if (pagesArr.length === 0) return null;

  const redirectMap = new Map(
    (ej?.query?.redirects || []).map((r) => [r.from.toLowerCase(), r.to.toLowerCase()])
  );
  const normMap = new Map(
    (ej?.query?.normalized || []).map((n) => [n.from.toLowerCase(), n.to.toLowerCase()])
  );
  let target = title.toLowerCase();
  if (normMap.has(target)) target = normMap.get(target);
  if (redirectMap.has(target)) target = redirectMap.get(target);

  return (
    pagesArr.find((p) => p.title.toLowerCase() === target) ||
    pagesArr.find((p) => p.title.toLowerCase() === title.toLowerCase()) ||
    pagesArr[0]
  );
}

/**
 * Queries Wikipedia Search + Infobox/Wikidata facts + plain-text extracts in strict relevance order.
 */
export async function fetchWikipediaDetailed(query) {
  try {
    const qIntent = parseQuestionIntent(query);
    const cleaned = cleanSearchQuery(query);
    const entityTerm = qIntent.targetEntity || cleaned;

    // For structured questions (e.g. "who is ceo of google"), search the target entity ("google")
    // AND the full query ("ceo of google") in parallel so we get both the entity's infobox and person/topic hit.
    const [entityHits, fullHits] =
      qIntent.type !== 'general' && entityTerm.toLowerCase() !== cleaned.toLowerCase()
        ? await Promise.all([runWikiSearch(entityTerm), runWikiSearch(cleaned)])
        : [await runWikiSearch(entityTerm), []];

    let hits = entityHits.length > 0 ? entityHits : fullHits;
    if (hits.length === 0 && cleaned.toLowerCase() !== String(query).trim().toLowerCase()) {
      hits = await runWikiSearch(String(query).trim());
    }
    if (hits.length === 0) return null;

    const matchBasis = qIntent.type !== 'general' ? entityTerm : cleaned;
    const coreTokens = getCoreTokens(matchBasis);
    const rankedHits = hits
      .map((hit, idx) => ({
        hit,
        idx,
        relevance: scoreWikiHitRelevance(hit, coreTokens, matchBasis),
      }))
      .filter((entry) => entry.relevance > 0)
      .sort((a, b) => b.relevance - a.relevance || a.idx - b.idx);

    if (rankedHits.length === 0) return null;

    const selectedHits = rankedHits.slice(0, 2).map((e) => e.hit);
    // If full query returned a different top article (e.g. "Sundar Pichai" for "who is ceo of google"), include it as secondary
    if (
      fullHits.length > 0 &&
      !selectedHits.some((h) => h.title.toLowerCase() === fullHits[0].title.toLowerCase()) &&
      !/\(disambiguation\)$/i.test(fullHits[0].title)
    ) {
      if (selectedHits.length >= 2) selectedHits[1] = fullHits[0];
      else selectedHits.push(fullHits[0]);
    }

    // Fetch each Wikipedia page individually so MediaWiki never rejects multi-title rvsection=0 or truncates via exlimit=1
    const [primary, secondary] = await Promise.all([
      fetchWikiSinglePage(selectedHits[0].title, { includeInfobox: true }),
      selectedHits[1] ? fetchWikiSinglePage(selectedHits[1].title, { includeInfobox: false }) : Promise.resolve(null),
    ]);

    if (!primary) return null;

    const wikitext =
      primary?.revisions?.[0]?.slots?.main?.['*'] ||
      primary?.revisions?.[0]?.['*'] ||
      '';
    const wikibaseItem = primary?.pageprops?.wikibase_item || null;

    // Extract direct structured fact from Infobox first (0 extra calls), then Wikidata fallback
    let directFact = extractFactFromInfobox(wikitext, qIntent);
    if (!directFact && wikibaseItem && qIntent.type !== 'general') {
      directFact = await fetchWikidataFact(wikibaseItem, qIntent);
    }

    return {
      title: primary.title,
      url:
        primary.fullurl ||
        `https://en.wikipedia.org/wiki/${encodeURIComponent(primary.title.replace(/\s+/g, '_'))}`,
      extract: primary.extract,
      wikibaseItem,
      directFact,
      questionIntent: qIntent,
      secondary: secondary
        ? {
            title: secondary.title,
            url:
              secondary.fullurl ||
              `https://en.wikipedia.org/wiki/${encodeURIComponent(secondary.title.replace(/\s+/g, '_'))}`,
            snippet: secondary.extract.split(/(?<=[.!?])\s+/).slice(0, 3).join(' ').slice(0, 420),
          }
        : null,
    };
  } catch {
    return null;
  }
}

function flattenDdgRelated(items = [], acc = []) {
  for (const entry of items) {
    if (entry?.Text) {
      acc.push(entry.Text);
    } else if (Array.isArray(entry?.Topics)) {
      flattenDdgRelated(entry.Topics, acc);
    }
    if (acc.length >= 4) break;
  }
  return acc;
}

function stripHtmlTags(html = '') {
  return String(html || '')
    .replace(/<pre><code>/gi, '\n`')
    .replace(/<\/code><\/pre>/gi, '`\n')
    .replace(/<code>([^<]+)<\/code>/gi, '`$1`')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractFactFromDdgInfobox(infoboxFacts = [], qIntent = { type: 'general' }) {
  if (!Array.isArray(infoboxFacts) || infoboxFacts.length === 0 || !qIntent || qIntent.type === 'general') {
    return null;
  }
  const typeLabelMap = {
    ceo: ['ceo', 'chief executive'],
    founder: ['founder', 'founders', 'creator'],
    capital: ['capital'],
    headquarters: ['headquarters', 'location', 'based'],
    founded_date: ['founded', 'established', 'born', 'released'],
    currency: ['currency'],
    population: ['population'],
    author: ['author', 'writer'],
    leader: [qIntent.roleHint || qIntent.label || 'leader'],
  };
  const targets = typeLabelMap[qIntent.type] || [];
  for (const row of infoboxFacts) {
    const lbl = String(row.label || '').toLowerCase();
    if (targets.some((t) => t && lbl.includes(t))) {
      return { label: qIntent.label || row.label, value: row.value, source: 'DuckDuckGo Infobox' };
    }
  }
  return null;
}

/**
 * Queries DuckDuckGo Instant Answer JSON API (Abstract, Answer, Definition, Infobox, Related).
 */
export async function fetchDuckDuckGoInstant(query) {
  const qIntent = parseQuestionIntent(query);
  const tryFetch = async (term) => {
    const url = `https://api.duckduckgo.com/?q=${encodeURIComponent(
      term
    )}&format=json&no_html=1&skip_disambig=1`;
    const res = await fetch(url, { headers: FETCH_HEADERS, signal: AbortSignal.timeout(2800) });
    if (!res.ok) return null;
    const data = await res.json();
    const answer = typeof data.Answer === 'string' ? data.Answer.trim() : '';
    const abstract = data.AbstractText || data.Definition || '';
    const infoboxFacts = Array.isArray(data.Infobox?.content)
      ? data.Infobox.content
          .filter((c) => c?.label && c?.value && typeof c.value === 'string')
          .slice(0, 6)
          .map((c) => ({ label: c.label, value: c.value }))
      : [];
    const related = flattenDdgRelated(data.RelatedTopics || []);
    if (!answer && !abstract && related.length === 0 && infoboxFacts.length === 0) return null;
    const directFact = extractFactFromDdgInfobox(infoboxFacts, qIntent);
    return {
      heading: data.Heading || term,
      answer,
      abstract,
      infoboxFacts,
      directFact,
      url: data.AbstractURL || data.DefinitionURL || '',
      related,
    };
  };

  try {
    const cleaned = cleanSearchQuery(query);
    const primaryTerm = qIntent.type !== 'general' && qIntent.targetEntity ? qIntent.targetEntity : cleaned;
    const first = await tryFetch(primaryTerm);
    if (first) return first;
    if (cleaned.toLowerCase() !== primaryTerm.toLowerCase()) {
      const second = await tryFetch(cleaned);
      if (second) return second;
    }
    if (cleaned.toLowerCase() !== String(query).trim().toLowerCase()) {
      return await tryFetch(String(query).trim());
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Queries StackExchange (StackOverflow / SuperUser) + HackerNews Algolia for tech, coding, OS & how-to answers.
 */
export async function fetchTechCommunityInsights(query) {
  const isTechOrHowTo =
    /\b(code|coding|programming|python|javascript|typescript|react|node|nodejs|java|c\+\+|sql|api|cloud|aws|gcp|azure|ai|llm|docker|kubernetes|linux|ubuntu|windows|mac|git|github|software|startup|developer|algorithm|oops|database|http|https|rest|graphql|css|html|error|bug|fix|install|wifi|ram|ssd|cpu|gpu|npm|vite|express|sqlite|how\s+to)\b/i.test(
      query
    );
  if (!isTechOrHowTo) return [];

  const cleaned = cleanSearchQuery(query);
  const site = /\b(windows|ubuntu|linux|wifi|ssd|ram|cpu|gpu|bios|hardware|router|excel|word|shortcut)\b/i.test(
    query
  )
    ? 'superuser'
    : 'stackoverflow';

  const hnPromise = fetch(
    `https://hn.algolia.com/api/v1/search?query=${encodeURIComponent(cleaned)}&tags=story&hitsPerPage=2`,
    { headers: FETCH_HEADERS, signal: AbortSignal.timeout(2500) }
  )
    .then((r) => (r.ok ? r.json() : null))
    .then((json) =>
      (json?.hits || [])
        .filter((h) => h.title && (h.url || h.objectID))
        .map((h) => ({
          title: h.title,
          url: h.url || `https://news.ycombinator.com/item?id=${h.objectID}`,
          points: h.points || 0,
          source: 'HackerNews',
          answerSnippet: '',
        }))
    )
    .catch(() => []);

  const sePromise = (async () => {
    try {
      const qRes = await fetch(
        `https://api.stackexchange.com/2.3/search/advanced?order=desc&sort=relevance&accepted=True&pagesize=2&site=${site}&q=${encodeURIComponent(
          cleaned
        )}`,
        { headers: FETCH_HEADERS, signal: AbortSignal.timeout(2600) }
      );
      if (!qRes.ok) return [];
      const qJson = await qRes.json();
      const items = (qJson?.items || []).filter((item) => item.title && item.link);
      if (items.length === 0) return [];

      // Fetch accepted answer body for the top matching question
      const topAnswerId = items[0]?.accepted_answer_id;
      let topAnswerSnippet = '';
      if (topAnswerId) {
        try {
          const aRes = await fetch(
            `https://api.stackexchange.com/2.3/answers/${topAnswerId}?order=desc&sort=votes&site=${site}&filter=withbody`,
            { headers: FETCH_HEADERS, signal: AbortSignal.timeout(2200) }
          );
          if (aRes.ok) {
            const aJson = await aRes.json();
            const rawBody = aJson?.items?.[0]?.body || '';
            topAnswerSnippet = stripHtmlTags(rawBody).slice(0, 420);
          }
        } catch {}
      }

      const label = site === 'superuser' ? 'SuperUser' : 'StackOverflow';
      return items.map((item, idx) => ({
        title: stripHtmlTags(item.title),
        url: item.link,
        points: item.score || 0,
        source: label,
        answerSnippet: idx === 0 ? topAnswerSnippet : '',
      }));
    } catch {
      return [];
    }
  })();

  const [hnHits, seHits] = await Promise.all([hnPromise, sePromise]);
  return [...seHits, ...hnHits].slice(0, 4);
}

/**
 * Reconstructs plain-text abstract from OpenAlex inverted index format.
 */
function reconstructOpenAlexAbstract(invertedIndex) {
  if (!invertedIndex || typeof invertedIndex !== 'object') return '';
  const words = [];
  for (const [word, positions] of Object.entries(invertedIndex)) {
    if (!Array.isArray(positions)) continue;
    for (const pos of positions) {
      words[pos] = word;
    }
  }
  return words.filter(Boolean).join(' ').slice(0, 450);
}

function normalizeDoiUrl(rawDoi = '') {
  const clean = String(rawDoi || '').trim().replace(/^https?:\/\/(?:dx\.)?doi\.org\//i, '');
  return clean ? { doi: clean, doiUrl: `https://doi.org/${clean}` } : { doi: null, doiUrl: '' };
}

function isYearOutdated(year) {
  const y = Number(year);
  if (!Number.isFinite(y) || y < 1900) return false;
  return new Date().getFullYear() - y >= 6;
}

function isScholarlyWorkRelevant(title = '', abstract = '', cleanedQuery = '') {
  const tokens = getCoreTokens(cleanedQuery).filter(
    (t) => t.length >= 3 && !/^(best|good|compare|versus|between|recommend|suggest|top|under|price|review|vs)$/.test(t)
  );
  if (tokens.length === 0) return true;
  const hay = `${title} ${abstract}`.toLowerCase();
  const hits = tokens.filter((t) => hay.includes(t)).length;
  // Single distinctive term -> must match; multi-term -> require at least 1 strong token (or >=2 for 4+ token queries)
  const minRequired = tokens.length >= 4 ? 2 : 1;
  return hits >= minRequired;
}

/**
 * Queries OpenAlex scholarly API with verified authors, publication year, DOI, venue, and abstract.
 */
export async function fetchOpenAlexKnowledge(query) {
  const cleaned = cleanSearchQuery(query);
  if (cleaned.length < 3) return [];
  try {
    const url = `https://api.openalex.org/works?search=${encodeURIComponent(
      cleaned
    )}&per-page=3&select=title,publication_year,doi,authorships,primary_location,abstract_inverted_index`;
    const res = await fetchWithRetry(url, {}, { retries: 1, timeoutMs: 2800 });
    if (!res.ok) return [];
    const json = await res.json();
    const currentYear = new Date().getFullYear();

    return (json?.results || [])
      .filter((w) => w.title && (!w.publication_year || Number(w.publication_year) <= currentYear))
      .map((w) => {
        const authors = (w.authorships || [])
          .map((a) => a?.author?.display_name)
          .filter(Boolean)
          .slice(0, 4);
        const { doi, doiUrl } = normalizeDoiUrl(w.doi);
        const landingUrl = w.primary_location?.landing_page_url || '';
        const venue = w.primary_location?.source?.display_name || '';
        const year = w.publication_year ? Number(w.publication_year) : null;
        return {
          title: String(w.title).trim(),
          authors,
          year,
          doi,
          venue,
          url: doiUrl || landingUrl,
          abstract: reconstructOpenAlexAbstract(w.abstract_inverted_index),
          isOutdated: isYearOutdated(year),
          sourceType: 'OpenAlex',
        };
      })
      .filter((w) => w.url && (w.abstract || w.year || w.authors.length > 0) && isScholarlyWorkRelevant(w.title, w.abstract, cleaned))
      .slice(0, 2);
  } catch {
    return [];
  }
}

/**
 * Queries Crossref REST API for verified scholarly metadata (title, authors, year, DOI, journal).
 */
export async function fetchCrossrefWorks(query) {
  const cleaned = cleanSearchQuery(query);
  if (cleaned.length < 3) return [];
  try {
    const url = `https://api.crossref.org/works?query=${encodeURIComponent(
      cleaned
    )}&rows=2&select=title,author,DOI,published,published-print,published-online,container-title,URL`;
    const res = await fetchWithRetry(url, {}, { retries: 1, timeoutMs: 2800 });
    if (!res.ok) return [];
    const json = await res.json();
    const currentYear = new Date().getFullYear();

    return (json?.message?.items || [])
      .filter((item) => Array.isArray(item.title) && item.title[0] && item.DOI)
      .map((item) => {
        const dateParts =
          item.published?.['date-parts']?.[0] ||
          item['published-online']?.['date-parts']?.[0] ||
          item['published-print']?.['date-parts']?.[0] ||
          [];
        const year = Number(dateParts[0]) || null;
        if (year && year > currentYear) return null;
        const authors = (item.author || [])
          .map((a) => [a.given, a.family].filter(Boolean).join(' ').trim())
          .filter(Boolean)
          .slice(0, 4);
        const { doi, doiUrl } = normalizeDoiUrl(item.DOI);
        const venue = Array.isArray(item['container-title']) ? item['container-title'][0] || '' : '';
        return {
          title: String(item.title[0]).trim(),
          authors,
          year,
          doi,
          venue,
          url: doiUrl || item.URL || '',
          abstract: '',
          isOutdated: isYearOutdated(year),
          sourceType: 'Crossref',
        };
      })
      .filter((w) => w && w.url && isScholarlyWorkRelevant(w.title, '', cleaned))
      .slice(0, 2);
  } catch {
    return [];
  }
}

/**
 * Queries NCBI PubMed E-utilities for biomedical, healthcare, clinical, and nutrition research.
 */
export async function fetchPubMedArticles(query) {
  const cleaned = cleanSearchQuery(query);
  if (cleaned.length < 3) return [];
  const isHealthQuery =
    /\b(health|medical|medicine|clinical|hospital|doctor|therapy|treatment|drug|vaccine|symptom|disease|diabetes|heart|blood|vitamin|supplement|diet|nutrition|mental|anxiety|sleep|surgery|clinic|pharmacy|insurance|diagnosis|cancer|covid|infection|antibiotic|pain|protein|creatine)\b/i.test(
      query
    );
  if (!isHealthQuery) return [];

  try {
    const esearchUrl = `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?db=pubmed&term=${encodeURIComponent(
      cleaned
    )}&retmax=2&retmode=json&sort=relevance`;
    const sr = await fetchWithRetry(esearchUrl, {}, { retries: 1, timeoutMs: 2800 });
    if (!sr.ok) return [];
    const sj = await sr.json();
    const ids = (sj?.esearchresult?.idlist || []).filter(Boolean).slice(0, 2);
    if (ids.length === 0) return [];

    const esummaryUrl = `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?db=pubmed&id=${encodeURIComponent(
      ids.join(',')
    )}&retmode=json`;
    const sumRes = await fetchWithRetry(esummaryUrl, {}, { retries: 1, timeoutMs: 2800 });
    if (!sumRes.ok) return [];
    const sumJson = await sumRes.json();
    const resultMap = sumJson?.result || {};

    return ids
      .map((pmid) => {
        const rec = resultMap[pmid];
        if (!rec || !rec.title) return null;
        const yearMatch = String(rec.pubdate || '').match(/\b(19|20)\d{2}\b/);
        const year = yearMatch ? Number(yearMatch[0]) : null;
        const authors = (rec.authors || [])
          .map((a) => a?.name)
          .filter(Boolean)
          .slice(0, 4);
        const doiObj = (rec.articleids || []).find((a) => a?.idtype === 'doi');
        const { doi } = normalizeDoiUrl(doiObj?.value || '');
        return {
          title: String(rec.title).replace(/\.$/, '').trim(),
          authors,
          year,
          doi,
          pmid: String(pmid),
          venue: rec.fulljournalname || rec.source || 'PubMed',
          url: `https://pubmed.ncbi.nlm.nih.gov/${encodeURIComponent(String(pmid))}/`,
          abstract: '',
          isOutdated: isYearOutdated(year),
          sourceType: 'PubMed',
        };
      })
      .filter(Boolean);
  } catch {
    return [];
  }
}

/**
 * Queries Wikidata entities directly when Wikipedia lacks a direct article or needs extra context.
 */
export async function fetchWikidataSearch(query) {
  const cleaned = cleanSearchQuery(query);
  if (cleaned.length < 2) return [];
  try {
    const url = `https://www.wikidata.org/w/api.php?action=wbsearchentities&search=${encodeURIComponent(
      cleaned
    )}&language=en&limit=3&format=json`;
    const res = await fetchWithRetry(url, {}, { retries: 1, timeoutMs: 2400 });
    if (!res.ok) return [];
    const json = await res.json();
    return (json?.search || [])
      .filter((e) => e.label && e.description)
      .map((e) => ({
        id: e.id,
        label: e.label,
        description: e.description,
        url: e.concepturi || `https://www.wikidata.org/wiki/${e.id}`,
      }));
  } catch {
    return [];
  }
}

/**
 * Deduplicates verified academic & reference citations without fabricating missing metadata.
 */
export function buildVerifiedCitations({ wiki, ddg, techHits, openAlex, crossref, pubmed }) {
  const citations = [];
  const seenKey = new Set();

  const pushCitation = (entry) => {
    if (!entry?.title || !entry?.url) return;
    const dedup = entry.doi ? `doi:${entry.doi.toLowerCase()}` : `url:${entry.url.toLowerCase()}`;
    if (seenKey.has(dedup)) return;
    seenKey.add(dedup);
    citations.push({
      title: entry.title,
      authors: Array.isArray(entry.authors) ? entry.authors : [],
      year: entry.year || null,
      doi: entry.doi || null,
      pmid: entry.pmid || null,
      venue: entry.venue || null,
      url: entry.url,
      sourceType: entry.sourceType,
      isOutdated: Boolean(entry.isOutdated),
      supportsClaim: entry.supportsClaim || null,
    });
  };

  for (const pm of pubmed || []) {
    pushCitation({
      ...pm,
      supportsClaim: `Peer-reviewed biomedical citation (${pm.venue || 'PubMed'})`,
    });
  }
  for (const oa of openAlex || []) {
    pushCitation({
      ...oa,
      supportsClaim: oa.abstract
        ? `Academic abstract: ${oa.abstract.slice(0, 140)}...`
        : 'Scholarly publication indexed in OpenAlex',
    });
  }
  for (const cr of crossref || []) {
    pushCitation({
      ...cr,
      supportsClaim: `DOI-verified publication${cr.venue ? ` in ${cr.venue}` : ''}`,
    });
  }
  if (wiki?.url) {
    pushCitation({
      title: wiki.title,
      url: wiki.url,
      sourceType: 'Wikipedia',
      supportsClaim: 'Background entity & factual summary',
    });
  }
  if (ddg?.url) {
    pushCitation({
      title: ddg.heading || 'DuckDuckGo Reference',
      url: ddg.url,
      sourceType: 'DuckDuckGo IA',
      supportsClaim: ddg.abstract ? ddg.abstract.slice(0, 140) : 'Reference overview',
    });
  }
  for (const h of techHits || []) {
    if (h.url) {
      pushCitation({
        title: h.title,
        url: h.url,
        sourceType: h.source || 'Community',
        supportsClaim: h.answerSnippet
          ? `Verified technical discussion: ${h.answerSnippet.slice(0, 130)}...`
          : `Community thread (${h.points || 0} score)`,
      });
    }
  }

  return citations.slice(0, 8);
}

/**
 * Runs multi-source live search in parallel with caching and verified citations.
 */
export async function searchWebLive(
  query,
  { includeWikipedia = true, includeAcademic = true, useCache = true } = {}
) {
  const cacheKey = `${String(query).trim().toLowerCase()}::w=${includeWikipedia}::a=${includeAcademic}`;
  if (useCache) {
    const cached = getCachedSearch(cacheKey);
    if (cached) return cached;
  }

  const [wiki, ddg, techHits, openAlex, crossref, pubmed, wikidata] = await Promise.all([
    includeWikipedia ? fetchWikipediaDetailed(query) : Promise.resolve(null),
    fetchDuckDuckGoInstant(query),
    fetchTechCommunityInsights(query),
    includeAcademic ? fetchOpenAlexKnowledge(query) : Promise.resolve([]),
    includeAcademic ? fetchCrossrefWorks(query) : Promise.resolve([]),
    includeAcademic ? fetchPubMedArticles(query) : Promise.resolve([]),
    includeWikipedia ? fetchWikidataSearch(query) : Promise.resolve([]),
  ]);

  const citations = buildVerifiedCitations({ wiki, ddg, techHits, openAlex, crossref, pubmed });

  const sources = [];
  for (const c of citations) {
    sources.push({
      title: `${c.title} (${c.sourceType}${c.year ? `, ${c.year}` : ''})`,
      url: c.url,
    });
  }
  if (wiki?.secondary?.url) {
    sources.push({ title: `${wiki.secondary.title} (Wikipedia)`, url: wiki.secondary.url });
  }
  if (!wiki && wikidata[0]?.url) {
    sources.push({ title: `${wikidata[0].label} (Wikidata)`, url: wikidata[0].url });
  }

  const seen = new Set();
  const uniqueSources = sources
    .filter((s) => {
      if (!s.url || seen.has(s.url)) return false;
      seen.add(s.url);
      return true;
    })
    .slice(0, 6);

  const result = {
    wiki,
    ddg,
    techHits,
    openAlex,
    crossref,
    pubmed,
    wikidata,
    citations,
    sources: uniqueSources,
  };

  if (useCache && (wiki || ddg || techHits.length || citations.length)) {
    setCachedSearch(cacheKey, result);
  }
  return result;
}

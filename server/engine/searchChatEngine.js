/**
 * Nexora AI Search & Conversational Assistant Engine (Gemini / ChatGPT / Perplexity style)
 * - Fast structured responses with Markdown Tables, Key Takeaways, Pros/Cons, and Follow-up Prompts
 * - Supports Cloud LLM (Gemini / OpenAI) + Local Ollama grounded with live search results
 * - Rich zero-key intelligence for Comparisons, "Best X under ₹Y" Recommendations, Active Decision Q&A, and General Knowledge
 */

import { KNOWLEDGE_BASE, findCuratedMatch } from './knowledgeBase.js';
import { processInput } from './inputProcessor.js';
import { recognizeIntent } from './nlpProcessor.js';
import { extractStructuredFactsFromText } from './aiWorker.js';
import { searchWebLive, parseQuestionIntent } from './webSearch.js';
import { callGeminiAPI } from './geminiClient.js';

/**
 * Extracts sentences from retrieved knowledge text that directly answer the user's question.
 */
function extractRelevantSentences(textBlocks = [], qIntent, rawQuery, directFactValue = '') {
  const combined = textBlocks
    .filter(Boolean)
    .join('\n')
    .replace(/\n==+[^=\n]+==+\n/g, ' ');
  if (!combined) return [];

  const sentences = combined
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.replace(/\s+/g, ' ').trim())
    .filter((s) => s.length >= 25 && s.length <= 360);

  const keywords = (qIntent?.keywords || []).map((k) => k.toLowerCase());
  const factLower = String(directFactValue || '').toLowerCase();
  const queryWords = String(rawQuery || '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 2 && !['who', 'what', 'when', 'where', 'why', 'how', 'the', 'for', 'and'].includes(w));

  const scored = sentences.map((sentence, idx) => {
    const lower = sentence.toLowerCase();
    let score = 0;

    if (factLower && lower.includes(factLower)) score += 20;
    for (const kw of keywords) {
      if (lower.includes(kw)) score += 8;
    }
    for (const qw of queryWords) {
      if (lower.includes(qw)) score += 2;
    }
    // Slight preference for earlier sentences when scores tie
    return { sentence, score, idx };
  });

  const best = scored
    .filter((s) => s.score >= 8)
    .sort((a, b) => b.score - a.score || a.idx - b.idx);

  const unique = [];
  for (const item of best) {
    if (!unique.some((u) => u === item.sentence)) {
      unique.push(item.sentence);
    }
    if (unique.length >= 3) break;
  }
  return unique;
}

function parseWikipediaSections(extract = '') {
  const parts = String(extract).split(/\n==+\s*([^=\n]+?)\s*==+\n/g);
  const overview = (parts[0] || '').trim();
  const sections = [];
  for (let i = 1; i < parts.length; i += 2) {
    const heading = (parts[i] || '').trim();
    const body = (parts[i + 1] || '').trim();
    if (
      heading &&
      body.length > 60 &&
      !/^(see also|references|external links|further reading|notes|bibliography)$/i.test(heading)
    ) {
      sections.push({
        heading,
        summary: body.split(/(?<=[.!?])\s+/).slice(0, 3).join(' ').slice(0, 420),
      });
    }
  }
  return { overview, sections: sections.slice(0, 3) };
}

function buildCuratedComparisonMarkdown(items, userQuery) {
  const names = items.map((i) => i.name);
  const lines = [];
  lines.push(`### ${names.join(' vs ')} — Detailed Comparison`);
  lines.push(
    `Here is a structured comparison across Indian pricing, user consensus, strengths, and trade-offs:`
  );

  // Markdown Table
  const header = `| Feature | ${items.map((i) => i.name).join(' | ')} |`;
  const sep = `| --- | ${items.map(() => '---').join(' | ')} |`;
  const rowPrice = `| **India Price / Fees** | ${items.map((i) => i.priceEstimate).join(' | ')} |`;
  const rowRating = `| **Rating** | ${items.map((i) => `${i.userRating}/5`).join(' | ')} |`;
  const rowBestFor = `| **Best For** | ${items.map((i) => i.bestFor).join(' | ')} |`;

  lines.push([header, sep, rowPrice, rowRating, rowBestFor].join('\n'));

  for (const item of items) {
    lines.push(
      `**${item.name}**\n- **Advantage:** ${item.pros[0]}\n- **Trade-off:** ${item.cons[0]}`
    );
  }

  // Personalized CS / Management or Budget Verdict
  const hasMca = items.some((i) => i.id === 'mca-degree');
  const hasMba = items.some((i) => i.id === 'mba-degree');
  if (hasMca && hasMba) {
    const csMentioned = /\b(cs|computer|bca|coding|tech|software|it)\b/i.test(userQuery);
    lines.push(
      csMentioned
        ? `**Verdict for Your CS Background:** **MCA** is generally the stronger fit because it builds directly on your coding foundation with lower fees (₹1.5L–₹5L at NITs) and direct SDE/AI/Cloud placements. Choose **MBA** only if you specifically want to transition out of coding into Product Management, Consulting, or Finance.`
        : `**Quick Verdict:** Choose **MCA** if you have a CS/BCA background and want software/AI engineering roles with lower fees. Choose **MBA** if you want Product Management, Consulting, Finance, or Business Leadership.`
    );
  } else {
    const topRated = [...items].sort((a, b) => (b.userRating || 0) - (a.userRating || 0))[0];
    lines.push(
      `**Quick Verdict:** **${topRated.name}** leads on overall consensus (${topRated.userRating}/5). Use the visual comparison below to apply your personal weights and background.`
    );
  }

  return lines.join('\n\n');
}

function buildRecommendationListMarkdown({ domain, domainLabel, budget, query }) {
  const lowerQ = String(query || '').toLowerCase();

  // Guard against unrelated sub-categories misclassified into a broad KB domain
  // (e.g., "best programming language" -> laptop, "best DSLR camera" -> smartphone, "best credit card" -> finance)
  const nonKbTopicPattern =
    /\b(programming language|coding language|language|framework|library|database|dslr|mirrorless|action camera|webcam|smartwatch|smart watch|tablet|ipad|television|smart tv|\btv\b|monitor|printer|router|keyboard|mouse|earbuds|tws|in-ear|neckband|credit card|debit card|bank account|health insurance|term insurance|life insurance|home loan|personal loan|mutual fund scheme|movie|book|game|bootcamp|ide|browser|vpn|antivirus)\b/i;

  if (nonKbTopicPattern.test(lowerQ)) {
    return null;
  }

  const wantsBike = /\b(bike|bikes|motorcycle|motorcycles|scooter|scooters|two[- ]?wheeler|tourer)\b/i.test(lowerQ);
  const wantsCar = /\b(car|cars|suv|suvs|sedan|sedans|hatchback|4[- ]?wheeler|family car)\b/i.test(lowerQ);
  const wantsDegree = /\b(degree|degrees|course|courses|masters|postgraduate|undergraduate|college|mca|mba|mtech|m\.tech|btech|b\.tech|bca)\b/i.test(lowerQ);
  const wantsBrokerApp = /\b(broker|demat|trading app|stock app|investing app|sip app|mutual fund app|zerodha|groww)\b/i.test(lowerQ);

  if (domain === 'career' && !wantsDegree) {
    return null;
  }
  if (domain === 'finance' && !wantsBrokerApp) {
    return null;
  }

  const candidates = KNOWLEDGE_BASE.filter((item) => {
    if (domain !== 'general' && item.domain !== domain) return false;
    if (domain === 'vehicle') {
      const isBikeItem = /motorcycle|bike/i.test(item.category);
      if (wantsBike && !isBikeItem) return false;
      if (wantsCar && isBikeItem) return false;
    }
    if (budget && item.priceNumeric && item.priceNumeric > budget.amount * 1.15) return false;
    return true;
  });

  if (candidates.length === 0) return null;

  // Score candidates cleanly by average criterion score + budget fit
  const ranked = candidates
    .map((item) => {
      const vals = Object.values(item.scores || {});
      const avg = vals.reduce((a, b) => a + b, 0) / (vals.length || 1);
      const budgetBonus = budget && item.priceNumeric && item.priceNumeric <= budget.amount ? 5 : 0;
      return { item, score: Math.round((avg + budgetBonus) * 10) / 10 };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 4);

  const lines = [];
  lines.push(
    `### Top ${domainLabel} Picks${budget ? ` Under ${budget.raw}` : ''}`
  );
  lines.push(`Based on India pricing, ratings, and overall capability, here are the top options matching "${query}":`);

  const tableRows = [
    '| Option | India Price | Rating | Best For |',
    '| --- | --- | --- | --- |',
    ...ranked.map(
      ({ item }) => `| **${item.name}** | ${item.priceEstimate} | ${item.userRating}/5 | ${item.bestFor} |`
    ),
  ];
  lines.push(tableRows.join('\n'));

  const top = ranked[0].item;
  lines.push(
    `**Top Recommendation — ${top.name}:** ${top.summary}\n- **Why it stands out:** ${top.pros[0]}\n- **Watch-out:** ${top.cons[0]}`
  );

  return {
    markdown: lines.join('\n\n'),
    topNames: ranked.map((r) => r.item.name),
  };
}

async function callLLMChat({ query, history = [], activeAnalysis, webContext, llmConfig }) {
  const systemPrompt = `You are Nexora AI Search, an intelligent assistant (like Google Gemini / ChatGPT) specialized in Indian & global decision-making, tech, careers (MCA/MBA/M.Tech), cars/EVs, and general knowledge.
Always structure your answer clearly with headings, bullet points, or Markdown tables where helpful. Use INR (₹, Lakh/Crore) for Indian pricing.
${activeAnalysis ? `\nActive Comparison Context:\nTitle: ${activeAnalysis.title}\nWinner: ${activeAnalysis.recommendation?.recommendedOption} (${activeAnalysis.recommendation?.recommendedScore}/100)\nRationale: ${activeAnalysis.recommendation?.rationale}` : ''}
${webContext ? `\nRetrieved Knowledge Context:\n${webContext.slice(0, 2400)}` : ''}`;

  const messages = [
    ...history.slice(-6).map((m) => ({
      role: m.role === 'assistant' ? 'assistant' : 'user',
      content: String(m.content || ''),
    })),
    { role: 'user', content: query },
  ];

  let llmFailureReason = null;

  if (llmConfig?.provider === 'openai' && llmConfig?.apiKey) {
    try {
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${llmConfig.apiKey}`,
        },
        body: JSON.stringify({
          model: llmConfig.model || 'gpt-4o-mini',
          temperature: 0.4,
          messages: [{ role: 'system', content: systemPrompt }, ...messages],
        }),
        signal: AbortSignal.timeout(18000),
      });
      if (res.ok) {
        const json = await res.json();
        const reply = json?.choices?.[0]?.message?.content;
        if (reply) return { reply, engine: 'OpenAI GPT' };
      } else {
        llmFailureReason = `OpenAI HTTP ${res.status}`;
      }
    } catch (err) {
      llmFailureReason = err?.message || 'OpenAI request failed';
    }
  }

  if (llmConfig?.provider === 'gemini' && llmConfig?.apiKey) {
    const convoText = messages
      .map((m) => `${m.role === 'assistant' ? 'Assistant' : 'User'}: ${m.content}`)
      .join('\n');
    const geminiRes = await callGeminiAPI({
      apiKey: llmConfig.apiKey,
      model: llmConfig.model,
      text: `${systemPrompt}\n\n${convoText}`,
      temperature: 0.4,
      useGoogleSearch: true,
    });
    if (geminiRes?.text) {
      return {
        reply: geminiRes.text,
        engine: geminiRes.engine,
        sources: geminiRes.sources || [],
      };
    }
    if (geminiRes?.error) {
      llmFailureReason = `Gemini (${geminiRes.error})`;
    }
  }

  const ollamaUrl = llmConfig?.ollamaUrl || process.env.OLLAMA_URL || 'http://127.0.0.1:11434';
  try {
    const tagsRes = await fetch(`${ollamaUrl}/api/tags`, { signal: AbortSignal.timeout(500) });
    if (tagsRes.ok) {
      const tagsJson = await tagsRes.json();
      const modelName = llmConfig?.model || tagsJson?.models?.[0]?.name;
      if (modelName) {
        const genRes = await fetch(`${ollamaUrl}/api/generate`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: modelName,
            prompt: `${systemPrompt}\n\nUser: ${query}\nAssistant:`,
            stream: false,
          }),
          signal: AbortSignal.timeout(20000),
        });
        if (genRes.ok) {
          const genJson = await genRes.json();
          if (genJson?.response) return { reply: genJson.response, engine: `Ollama (${modelName})` };
        }
      }
    }
  } catch {}

  return llmFailureReason ? { error: llmFailureReason } : null;
}

/**
 * Determines whether a short query is genuinely an anaphoric follow-up to the previous user turn
 * rather than a brand-new standalone search query.
 */
function resolveEffectiveQuery(rawQuery, history = []) {
  if (!history.length) return rawQuery;
  const lastUserTurn = [...history].reverse().find((m) => m.role === 'user')?.content || '';
  if (!lastUserTurn) return rawQuery;

  const trimmed = rawQuery.trim();
  const wordCount = trimmed.split(/\s+/).length;
  const hasPronounRef = /\b(it|its|that|them|their|those|these|both|runner[- ]?up)\b/i.test(trimmed);
  const isBareFollowUp =
    /^(?:what\s+about|how\s+about|and|tell\s+me)?\s*(?:the\s+)?(?:pros|cons|pros\s+and\s+cons|advantages|disadvantages|risks|benefits|price|cost|fees|specs|more|details|explain\s+simply|summary)\??$/i.test(
      trimmed
    );

  if (hasPronounRef || (wordCount <= 6 && isBareFollowUp)) {
    return `${lastUserTurn} — ${trimmed}`;
  }
  return rawQuery;
}

/**
 * Matches curated KNOWLEDGE_BASE entries accurately without false positives on unrelated questions.
 */
function findCuratedHitsForQuery(effectiveQuery, extractedAlternatives = []) {
  const curatedHits = [];

  if (extractedAlternatives.length >= 2) {
    for (const alt of extractedAlternatives) {
      const m = findCuratedMatch(alt);
      if (m && !curatedHits.some((h) => h.id === m.item.id)) {
        curatedHits.push(m.item);
      }
    }
    return curatedHits;
  }

  // Match aliases across ALL KNOWLEDGE_BASE entries, longest alias first to prefer specific models
  const aliasPairs = [];
  for (const item of KNOWLEDGE_BASE) {
    for (const alias of item.aliases) {
      aliasPairs.push({ alias, item });
    }
  }
  aliasPairs.sort((a, b) => b.alias.length - a.alias.length);

  const lowerQ = effectiveQuery.toLowerCase();
  const matchedSpans = [];

  for (const { alias, item } of aliasPairs) {
    if (curatedHits.some((h) => h.id === item.id)) continue;
    const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`, 'i');
    const match = regex.exec(lowerQ);
    if (!match) continue;

    // Skip if this alias is only a substring of a longer already-matched alias
    const start = match.index;
    const end = start + match[0].length;
    const overlapsExisting = matchedSpans.some(([s, e]) => start >= s && end <= e);
    if (overlapsExisting) continue;

    matchedSpans.push([start, end]);
    curatedHits.push(item);
  }

  return curatedHits;
}

/**
 * Checks if the user is asking a specific factual/subtopic question (e.g. "who founded Zerodha",
 * "AWS Lambda pricing", "how to prepare for MCA") rather than a general product overview.
 */
function isSpecificSubtopicQuery(query) {
  return /\b(who\s+(?:founded|created|invented|built|owns|is\s+ceo)|when\s+(?:was|did)|where\s+is|syllabus|exam|eligibility|admission|cut\s*off|lambda|s3|ec2|kubernetes|release\s+date|how\s+to\s+(?:use|prepare|crack|apply|install|buy|learn)|tutorial|history\s+of|founder|ceo|headquarters|meaning\s+of)\b/i.test(
    query
  );
}

/**
 * Checks whether the query is genuinely asking about the currently active comparison dashboard.
 */
function isQueryAboutActiveAnalysis(query, activeAnalysis, curatedHits) {
  if (!activeAnalysis || curatedHits.length > 0) return false;
  const lowerQ = query.toLowerCase();

  // Never hijack obvious general-knowledge or unrelated category searches
  if (/^(?:what\s+is|who\s+is|who\s+founded|define|how\s+to|when\s+was|where\s+is)\b/i.test(lowerQ)) {
    return false;
  }

  // Explicit references to the current comparison
  if (
    /\b(this\s+comparison|this\s+analysis|this\s+decision|current\s+comparison|above\s+result|our\s+comparison|my\s+comparison|runner[- ]?up|winning\s+option)\b/i.test(
      lowerQ
    )
  ) {
    return true;
  }

  // Score/criteria/winner questions without introducing an unrelated topic
  if (
    /\b(weighted\s+score|profile\s+fit|margin|highest\s+weight|criteria\s+weight|why\s+did\s+.*\s+win)\b/i.test(
      lowerQ
    )
  ) {
    return true;
  }

  // Only match active alternative names if >= 2 alternatives or a full alternative name + decision context
  const matchedAlts = (activeAnalysis.alternatives || []).filter((a) => {
    const fullName = a.name.toLowerCase().replace(/\s*\([^)]*\)/g, '').trim();
    const inputName = (a.inputName || '').toLowerCase().trim();
    return (
      (fullName.length >= 4 && lowerQ.includes(fullName)) ||
      (inputName.length >= 4 && lowerQ.includes(inputName))
    );
  });

  if (matchedAlts.length >= 2) return true;
  if (
    matchedAlts.length === 1 &&
    /\b(winner|won|score|risk|risks|instead|runner[- ]?up|rank|margin|fit)\b/i.test(lowerQ)
  ) {
    return true;
  }

  return false;
}

/**
 * Main AI Search & Chat entry point.
 */
export async function runAiSearchChat({
  query,
  history = [],
  activeAnalysis = null,
  enableWebResearch = true,
  llmConfig = null,
}) {
  const rawQuery = String(query || '').trim();
  if (!rawQuery) {
    const err = new Error('Please enter a search query or question.');
    err.statusCode = 400;
    throw err;
  }

  const effectiveQuery = resolveEffectiveQuery(rawQuery, history);
  const inputStage = processInput({ description: effectiveQuery, alternatives: [], preferences: '' });
  const intent = recognizeIntent(inputStage);
  const lowerQ = effectiveQuery.toLowerCase();

  const curatedHits = findCuratedHitsForQuery(effectiveQuery, inputStage.entities.alternatives);
  const isSpecificSubQuestion = isSpecificSubtopicQuery(effectiveQuery);

  const isComparisonQuery =
    inputStage.entities.alternatives.length >= 2 || curatedHits.length >= 2;
  const isBestQuery = /\b(best|top|recommend|suggest|which\s+.*\s+buy)\b/i.test(lowerQ);

  // Pre-compute curated recommendation list if applicable so we know whether live web search is needed
  const bestRes =
    !isComparisonQuery && isBestQuery && intent.domain !== 'general'
      ? buildRecommendationListMarkdown({
          domain: intent.domain,
          domainLabel: intent.domainLabel,
          budget: inputStage.entities.budget,
          query: effectiveQuery,
        })
      : null;

  const isActiveContextQ = isQueryAboutActiveAnalysis(effectiveQuery, activeAnalysis, curatedHits);
  const hasCloudLlm = Boolean(
    (llmConfig?.provider === 'gemini' || llmConfig?.provider === 'openai') && llmConfig?.apiKey
  );

  let webResults = { wiki: null, ddg: null, techHits: [], openAlex: [], wikidata: [], sources: [] };

  // 1. Primary AI Search Engine: Google Gemini (+ Google Search Grounding) / OpenAI / Local Ollama — NO Wikipedia
  const llmReply = await callLLMChat({
    query: rawQuery,
    history,
    activeAnalysis: isActiveContextQ ? activeAnalysis : null,
    webContext: '',
    llmConfig,
  });

  if (llmReply?.reply) {
    const detectedForCompare =
      curatedHits.length >= 2
        ? curatedHits.map((c) => c.name)
        : inputStage.entities.alternatives.length >= 2
        ? inputStage.entities.alternatives
        : null;

    return {
      reply: llmReply.reply,
      engine: llmReply.engine,
      sources: llmReply.sources || [],
      suggestedCompareOptions: detectedForCompare?.slice(0, 4) || null,
      followUpPrompts: [
        'Compare the pros and cons in a table',
        'Which fits my background and budget best?',
        'Explain in simple terms with key takeaways',
      ],
    };
  }
  const llmErrorNotice = llmReply?.error || null;

  // Fetch non-Wikipedia live sources (DuckDuckGo, StackOverflow/SuperUser, HN, OpenAlex) only when needed as fallback
  const needsLiveSearch =
    !isActiveContextQ &&
    ((isComparisonQuery && curatedHits.length < 2) ||
      (!isComparisonQuery && !bestRes && (curatedHits.length === 0 || isSpecificSubQuestion)));

  if (enableWebResearch && needsLiveSearch && (!hasCloudLlm || llmErrorNotice)) {
    if (inputStage.entities.alternatives.length >= 2 && curatedHits.length < 2) {
      const [resA, resB] = await Promise.all([
        searchWebLive(inputStage.entities.alternatives[0], { includeWikipedia: false }),
        searchWebLive(inputStage.entities.alternatives[1], { includeWikipedia: false }),
      ]);
      webResults = {
        wiki: null,
        wikiPair: [resA, resB],
        ddg: resA.ddg || resB.ddg,
        techHits: [...(resA.techHits || []), ...(resB.techHits || [])].slice(0, 4),
        openAlex: [...(resA.openAlex || []), ...(resB.openAlex || [])].slice(0, 2),
        wikidata: [],
        sources: [...(resA.sources || []), ...(resB.sources || [])].slice(0, 5),
      };
    } else {
      webResults = await searchWebLive(effectiveQuery, { includeWikipedia: false });
    }
  }

  const webContextBlob = [
    webResults.ddg?.answer || '',
    webResults.ddg?.abstract || '',
    ...(webResults.ddg?.related || []),
    ...(webResults.techHits || []).map((t) => `${t.title} ${t.answerSnippet || ''}`),
    ...(webResults.openAlex || []).map((w) => `${w.title}: ${w.abstract}`),
  ]
    .filter(Boolean)
    .join('\n');

  // 2. Built-in Gemini/Perplexity-style Structured Answer Synthesis (Zero-Key)
  let reply = '';
  let engine = 'Nexora AI Search';
  let suggestedCompareOptions = null;
  let followUpPrompts = [];

  if (isActiveContextQ) {
    // Active comparison Q&A
    const rec = activeAnalysis.recommendation;
    const lines = [
      `### Analysis Summary: ${activeAnalysis.title}`,
      rec.rationale,
    ];
    if (rec.optionExplanations?.length) {
      lines.push(
        '| Rank | Option | Score | Profile Fit | Key Reason |',
        '| --- | --- | --- | --- | --- |',
        ...rec.optionExplanations.map(
          (e) => `| #${e.rank} | **${e.name}** | ${e.weightedScore}/100 | ${e.profileFitPercent}% | ${e.whyChooseOverOthers} |`
        )
      );
    }
    reply = lines.join('\n\n');
    engine = 'Nexora Decision Context AI';
    followUpPrompts = [
      'Explain the biggest risks for the #1 choice',
      'When should I choose the runner-up instead?',
      'Which criteria had the highest weight?',
    ];
  } else if (curatedHits.length >= 2) {
    // Rich Curated Comparison Table
    reply = buildCuratedComparisonMarkdown(curatedHits, effectiveQuery);
    engine = 'Nexora India Knowledge + AI Search';
    suggestedCompareOptions = curatedHits.map((c) => c.name).slice(0, 4);
    followUpPrompts = [
      `What are the risks of ${curatedHits[0].name}?`,
      `Which is better value for money?`,
      `Explain who should pick ${curatedHits[1].name}`,
    ];
  } else if (bestRes) {
    // Ranked "Best X under ₹Y" Recommendation
    reply = bestRes.markdown;
    engine = 'Nexora Ranked Recommendation AI';
    suggestedCompareOptions = bestRes.topNames.slice(0, 3);
    followUpPrompts = [
      `Compare ${bestRes.topNames[0]} vs ${bestRes.topNames[1]}`,
      'Which one has the lowest long-term cost?',
      'Explain key trade-offs among these options',
    ];
  } else if (curatedHits.length === 1 && !isSpecificSubQuestion) {
    // Detailed Single Product / Degree Breakdown
    const item = curatedHits[0];
    const specRows = Object.entries(item.specs || {})
      .slice(0, 5)
      .map(([k, v]) => `| **${k}** | ${v} |`);
    reply = [
      `### ${item.name} — ${item.category}`,
      item.summary,
      ['| Attribute | Details |', '| --- | --- |', `| **India Price / Fees** | ${item.priceEstimate} |`, `| **User Rating** | ${item.userRating}/5 (${item.reviewCount}) |`, ...specRows].join('\n'),
      `**Key Advantages:**\n${item.pros.map((p) => `- ${p}`).join('\n')}`,
      `**Disadvantages & Risks:**\n${[...item.cons.slice(0, 2), ...item.risks.slice(0, 1)].map((c) => `- ${c}`).join('\n')}`,
      `**Best For:** ${item.bestFor}`,
    ].join('\n\n');
    engine = 'Nexora India Knowledge Base';
    followUpPrompts = [
      `What are the top alternatives to ${item.name}?`,
      `Is ${item.name} worth the price in India?`,
      `Explain the pros and cons simply`,
    ];
  } else if (webResults.wikiPair && inputStage.entities.alternatives.length >= 2) {
    // Unknown "X vs Y" Comparison synthesized from live Wikipedia + DuckDuckGo
    const [optA, optB] = inputStage.entities.alternatives;
    const [resA, resB] = webResults.wikiPair;
    const sumA = resA.ddg?.abstract || resA.wiki?.extract?.split(/(?<=[.!?])\s+/).slice(0, 2).join(' ') || `Evaluated within ${intent.domainLabel}`;
    const sumB = resB.ddg?.abstract || resB.wiki?.extract?.split(/(?<=[.!?])\s+/).slice(0, 2).join(' ') || `Evaluated within ${intent.domainLabel}`;

    reply = [
      `### ${optA} vs ${optB} — Overview & Comparison`,
      `| Aspect | ${optA} | ${optB} |`,
      `| --- | --- | --- |`,
      `| **Summary** | ${sumA.slice(0, 180)} | ${sumB.slice(0, 180)} |`,
      `| **Reference Source** | ${resA.wiki?.title || 'Domain Synthesis'} | ${resB.wiki?.title || 'Domain Synthesis'} |`,
      `Click **"Compare Visually Below"** to run the full 6-stage Nexora AI Worker with weighted criteria scoring and personalized fit!`,
    ].join('\n\n');
    engine = 'Nexora Live Knowledge Search';
    suggestedCompareOptions = [optA, optB];
    followUpPrompts = [
      `Which is better for beginners: ${optA} or ${optB}?`,
      `Compare ${optA} and ${optB} pros and cons`,
    ];
  } else if (
    webResults.wiki ||
    webResults.ddg ||
    webResults.techHits?.length > 0 ||
    webResults.openAlex?.length > 0 ||
    webResults.wikidata?.length > 0
  ) {
    // Rich Question-Focused Synthesis across DuckDuckGo, Wikipedia/Wikidata, StackExchange/HN & OpenAlex
    const qIntent = webResults.wiki?.questionIntent || parseQuestionIntent(effectiveQuery);
    const headingTitle =
      webResults.wiki?.title ||
      webResults.ddg?.heading ||
      webResults.wikidata?.[0]?.label ||
      effectiveQuery;
    const directFact = webResults.wiki?.directFact || null;
    const lines = [
      directFact && qIntent.label
        ? `### ${headingTitle} — ${qIntent.label}`
        : `### ${headingTitle}`,
    ];

    if (webResults.ddg?.answer) {
      lines.push(`**Instant Answer:** ${webResults.ddg.answer}`);
    }

    if (directFact?.value) {
      lines.push(
        `**Direct Answer:** **${directFact.value}** is the ${directFact.label} of ${headingTitle} *(${directFact.source})*.`
      );
    }

    const parsed = webResults.wiki ? parseWikipediaSections(webResults.wiki.extract) : { overview: '', sections: [] };
    const relevantSentences = extractRelevantSentences(
      [
        webResults.wiki?.secondary?.snippet || '',
        webResults.ddg?.abstract || '',
        webResults.wiki?.extract || '',
      ],
      qIntent,
      effectiveQuery,
      directFact?.value || ''
    );

    if (qIntent.type !== 'general' && relevantSentences.length > 0) {
      lines.push(relevantSentences.join(' '));
      const briefIntro = parsed.overview.split(/(?<=[.!?])\s+/).slice(0, 2).join(' ');
      if (briefIntro && !relevantSentences.some((s) => briefIntro.includes(s))) {
        lines.push(`**About ${headingTitle}:** ${briefIntro}`);
      }
    } else {
      const overviewText =
        webResults.ddg?.abstract ||
        parsed.overview.split(/(?<=[.!?])\s+/).slice(0, 4).join(' ');
      if (overviewText) {
        lines.push(overviewText);
      }
    }

    if (!webResults.wiki && !webResults.ddg?.abstract && webResults.wikidata?.length > 0) {
      lines.push(
        `**Knowledge Graph Matches:**\n${webResults.wikidata
          .map((w) => `- **${w.label}** — ${w.description}`)
          .join('\n')}`
      );
    }

    if (webResults.ddg?.infoboxFacts?.length > 0 && !directFact) {
      lines.push(
        ['| Key Detail | Value |', '| --- | --- |', ...webResults.ddg.infoboxFacts.map((f) => `| **${f.label}** | ${f.value} |`)].join(
          '\n'
        )
      );
    }

    const isProductDomain = ['smartphone', 'laptop', 'vehicle', 'audio'].includes(intent.domain);
    if (isProductDomain) {
      const { specs, detectedPrice } = extractStructuredFactsFromText(webContextBlob, intent.domain);
      if (detectedPrice || Object.keys(specs).length > 0) {
        const factRows = ['| Extracted Spec | Value |', '| --- | --- |'];
        if (detectedPrice) factRows.push(`| **Price** | ${detectedPrice} |`);
        for (const [k, v] of Object.entries(specs)) {
          factRows.push(`| **${k}** | ${v} |`);
        }
        lines.push(factRows.join('\n'));
      }
    }

    if (qIntent.type === 'general') {
      for (const sec of parsed.sections) {
        lines.push(`**${sec.heading}:** ${sec.summary}`);
      }
    }

    if (!parsed.overview && !webResults.ddg?.abstract && webResults.ddg?.related?.length > 0) {
      lines.push(
        `**Key Related Highlights:**\n${webResults.ddg.related.map((r) => `- ${r}`).join('\n')}`
      );
    }

    if (webResults.wiki?.secondary && qIntent.type === 'general') {
      lines.push(
        `**Related Concept — ${webResults.wiki.secondary.title}:** ${webResults.wiki.secondary.snippet}`
      );
    }

    const topAnsweredTech = webResults.techHits?.find((t) => t.answerSnippet);
    if (topAnsweredTech) {
      lines.push(
        `**Top Community Answer (${topAnsweredTech.source} — ${topAnsweredTech.title}):**\n${topAnsweredTech.answerSnippet}`
      );
    }

    if (webResults.techHits?.length > 0) {
      lines.push(
        `**Developer & Community Discussions:**\n${webResults.techHits
          .map((t) => `- ${t.title}${t.source ? ` [${t.source}]` : ''} (${t.points} pts)`)
          .join('\n')}`
      );
    }

    if (webResults.openAlex?.length > 0 && !webResults.wiki && !webResults.ddg?.abstract) {
      lines.push(
        `**Research & Academic Insights (OpenAlex):**\n${webResults.openAlex
          .map((w) => `- **${w.title}${w.year ? ` (${w.year})` : ''}:** ${w.abstract}`)
          .join('\n')}`
      );
    }

    reply = lines.join('\n\n');
    engine = 'Nexora Live Knowledge Search';
    if (qIntent.type !== 'general') {
      followUpPrompts = [
        ...(directFact?.value ? [`Tell me about ${directFact.value}`] : []),
        `Overview of ${headingTitle}`,
        qIntent.type === 'ceo' ? `Who founded ${headingTitle}?` : `Where is ${headingTitle} headquartered?`,
      ].slice(0, 3);
    } else {
      followUpPrompts = [
        `Explain ${headingTitle} in simple terms`,
        `What are the advantages and disadvantages?`,
      ];
    }
  }

  if (!reply) {
    reply = [
      `### Nexora AI Search`,
      `I couldn't find a direct live article for **"${rawQuery}"** without a cloud LLM key connected.`,
      `- **Tip 1:** Enter two options (e.g., \`Option A vs Option B\`) to run Nexora AI's full multi-criteria comparison engine.`,
      `- **Tip 2:** Add a free **Google Gemini API key** or **Local Ollama** in **AI Worker** settings (top right) for full ChatGPT/Gemini open-ended answers on any question.`,
    ].join('\n\n');
    followUpPrompts = [
      'MCA vs MBA for CS student',
      'Best 5G phone under ₹75,000',
      'Tata Nexon EV vs Hyundai Creta',
    ];
  }

  if (llmErrorNotice) {
    reply = `${reply}\n\n---\n**Cloud AI Fallback Note:** ${llmErrorNotice} — answered using built-in search.`;
  }

  return {
    reply,
    engine,
    sources: webResults.sources,
    suggestedCompareOptions:
      suggestedCompareOptions ||
      (inputStage.entities.alternatives.length >= 2 ? inputStage.entities.alternatives.slice(0, 4) : null),
    followUpPrompts,
  };
}

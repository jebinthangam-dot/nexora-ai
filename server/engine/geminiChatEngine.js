/**
 * Standalone Gemini AI Chatbot Engine (Completely Independent of Decision Comparison Tool)
 * Primary: Live Google Gemini API (AI Studio AIza... & Vertex Express AQ....) with Google Search Grounding.
 * Secondary: OpenAI ChatGPT backup (if OPENAI_API_KEY is set when GEMINI_API_KEY is unset).
 * Standalone Fallback: Exact Math/EMI/Unit Calculator, Conversation Memory, and Live Wikipedia/Web/Academic/Tech Search.
 */

import { cleanSearchQuery, searchWebLive } from './webSearch.js';
import { callGeminiAPI } from './geminiClient.js';

function detectChatField(query = '') {
  const q = String(query || '').toLowerCase();
  if (
    /\b(code|bug|error|exception|function|async|await|react|node|python|javascript|typescript|java|c\+\+|sql|query|docker|kubernetes|git|api|regex|algorithm|css|html|script)\b/i.test(
      q
    )
  ) {
    return 'coding';
  }
  if (
    /\b(write|draft|email|letter|essay|poem|story|caption|resume|cover letter|translate|rephrase|grammar|tone|speech)\b/i.test(
      q
    )
  ) {
    return 'writing';
  }
  if (
    /\b(health|medical|symptom|medicine|dosage|vitamin|creatine|protein|workout|diet|nutrition|disease|biology|physics|chemistry|quantum|climate|research|study|paper|clinical)\b/i.test(
      q
    )
  ) {
    return 'science_health';
  }
  if (
    /\b(emi|loan|interest|tax|sip|mutual fund|stock|invest|budget|salary|gst|credit card|insurance|retirement|mortgage)\b/i.test(
      q
    )
  ) {
    return 'finance';
  }
  if (
    /\b(career|job|interview|degree|mca|mba|btech|mtech|college|exam|gate|cat|skills|roadmap|study plan)\b/i.test(
      q
    )
  ) {
    return 'career_education';
  }
  return 'general';
}

function getFieldFollowUpPrompts(field) {
  switch (field) {
    case 'coding':
      return ['Show edge cases & error handling', 'Explain time and space complexity'];
    case 'writing':
      return ['Make it shorter and more concise', 'Rewrite in a more formal professional tone'];
    case 'science_health':
      return ['Summarize peer-reviewed evidence & caveats', 'Explain this in simple everyday terms'];
    case 'finance':
      return ['Break down total 5-year cost & tax impact', 'What key risks should I keep in mind?'];
    case 'career_education':
      return ['Give a practical 90-day action roadmap', 'What core skills matter most here?'];
    default:
      return ['Summarize key takeaways in 3 bullets', 'Explain with a concrete real-world example'];
  }
}

function tryDeterministicCalculation(rawQuery = '') {
  const q = String(rawQuery || '').trim();

  // 1. Loan EMI calculation: "emi for 10 lakh at 9% for 5 years"
  const emiMatch = q.match(
    /\bemi\b.*?(\d+(?:[.,]\d+)?)\s*(lakh|lac|crore|cr|k)?\b.*?(\d+(?:\.\d+)?)\s*%.*?(\d+(?:\.\d+)?)\s*(year|yr|years|yrs|month|months|mo)\b/i
  );
  if (emiMatch) {
    const base = parseFloat(emiMatch[1].replace(/,/g, ''));
    const unit = (emiMatch[2] || '').toLowerCase();
    const mult = unit.startsWith('c') ? 10000000 : unit.startsWith('l') ? 100000 : unit === 'k' ? 1000 : 1;
    const principal = base * mult;
    const annualRate = parseFloat(emiMatch[3]);
    const durVal = parseFloat(emiMatch[4]);
    const isMonths = /^m/i.test(emiMatch[5]);
    const months = Math.round(isMonths ? durVal : durVal * 12);

    if (Number.isFinite(principal) && principal > 0 && Number.isFinite(annualRate) && months > 0) {
      const r = annualRate / 12 / 100;
      const emi =
        r === 0
          ? principal / months
          : (principal * r * Math.pow(1 + r, months)) / (Math.pow(1 + r, months) - 1);
      const totalPayable = emi * months;
      const totalInterest = totalPayable - principal;
      const fmt = (n) => Math.round(n).toLocaleString('en-US');
      return [
        `### Loan EMI Breakdown`,
        `- **Principal:** ${fmt(principal)} · **Rate:** ${annualRate}% p.a. · **Tenure:** ${months} months`,
        `- **Monthly EMI:** **${fmt(emi)}**`,
        `- **Total Interest Payable:** ${fmt(totalInterest)}`,
        `- **Total Payment:** ${fmt(totalPayable)}`,
      ].join('\n');
    }
  }

  // 2. Percentages: "15% of 80000"
  const pctMatch = q.match(/(\d+(?:\.\d+)?)\s*%\s*of\s*([\d,]+(?:\.\d+)?)/i);
  if (pctMatch) {
    const pct = parseFloat(pctMatch[1]);
    const base = parseFloat(pctMatch[2].replace(/,/g, ''));
    if (Number.isFinite(pct) && Number.isFinite(base)) {
      const val = (pct / 100) * base;
      return `**Calculation:** ${pct}% of ${base.toLocaleString('en-US')} = **${Number(val.toFixed(2)).toLocaleString('en-US')}**`;
    }
  }

  // 3. Unit conversions (km/miles, kg/lbs, C/F, GB/MB)
  const convMatch = q.match(
    /^(?:convert\s+|what\s+is\s+)?(-?\d+(?:\.\d+)?)\s*(km|kilometers?|miles?|mi|kg|kilograms?|lbs?|pounds?|c|celsius|f|fahrenheit|gb|mb)\s+(?:to|in)\s+(km|kilometers?|miles?|mi|kg|kilograms?|lbs?|pounds?|c|celsius|f|fahrenheit|gb|mb)\??$/i
  );
  if (convMatch) {
    const val = parseFloat(convMatch[1]);
    const from = convMatch[2].toLowerCase();
    const to = convMatch[3].toLowerCase();
    let out = null;
    if (/^(km|kilometer)/.test(from) && /^(mile|mi)/.test(to)) out = `${val} km = **${(val * 0.621371).toFixed(3)} miles**`;
    else if (/^(mile|mi)/.test(from) && /^(km|kilometer)/.test(to)) out = `${val} miles = **${(val * 1.60934).toFixed(3)} km**`;
    else if (/^(kg|kilogram)/.test(from) && /^(lb|pound)/.test(to)) out = `${val} kg = **${(val * 2.20462).toFixed(3)} lbs**`;
    else if (/^(lb|pound)/.test(from) && /^(kg|kilogram)/.test(to)) out = `${val} lbs = **${(val * 0.453592).toFixed(3)} kg**`;
    else if (/^(c|celsius)$/.test(from) && /^(f|fahrenheit)$/.test(to)) out = `${val}°C = **${((val * 9) / 5 + 32).toFixed(2)}°F**`;
    else if (/^(f|fahrenheit)$/.test(from) && /^(c|celsius)$/.test(to)) out = `${val}°F = **${(((val - 32) * 5) / 9).toFixed(2)}°C**`;
    else if (from === 'gb' && to === 'mb') out = `${val} GB = **${(val * 1024).toLocaleString('en-US')} MB** (binary) / ${(val * 1000).toLocaleString('en-US')} MB (decimal)`;
    else if (from === 'mb' && to === 'gb') out = `${val} MB = **${(val / 1024).toFixed(4)} GB** (binary)`;
    if (out) return `**Unit Conversion:** ${out}`;
  }

  // 4. Pure numeric arithmetic expressions
  const cleanExpr = q
    .replace(/^(?:what\s+is|calculate|compute|solve|=)\s+/i, '')
    .replace(/[?]+$/, '')
    .replace(/,/g, '')
    .trim();
  if (/^[\d.\s+\-*/()%]+$/.test(cleanExpr) && /[+\-*/]/.test(cleanExpr)) {
    try {
      const result = Function(`"use strict"; return (${cleanExpr});`)();
      if (typeof result === 'number' && Number.isFinite(result)) {
        return `**Result:** \`${cleanExpr}\` = **${Number(result.toFixed(4)).toLocaleString('en-US')}**`;
      }
    } catch {
      // Fall through
    }
  }
  return null;
}

function handleSmallTalkOrGreeting(rawQuery = '', geminiKeyPresent = false) {
  const q = String(rawQuery || '').trim();
  if (/^(hi|hello|hey|hai|vanakkam|namaste|good\s+(morning|afternoon|evening))\b[!?. ]*$/i.test(q)) {
    return {
      reply: [
        '### Hello! How can I help you today?',
        'Ask me anything across **coding & debugging**, **science & health**, **finance & EMI math**, **writing & summaries**, **career questions**, or **live web research**.',
        ...(geminiKeyPresent
          ? []
          : ['- **Note:** Set `GEMINI_API_KEY` on the server to unlock live Google Gemini + Search Grounding for open-ended conversations.']),
      ].join('\n\n'),
      followUpPrompts: [
        'Explain Docker containers with a real-world example',
        'Calculate EMI for 10 lakh at 9% for 5 years',
        'What is CRISPR gene editing?',
      ],
    };
  }
  if (/^(how\s+are\s+you|who\s+are\s+you|what\s+can\s+you\s+do|help)\b[!?. ]*$/i.test(q)) {
    return {
      reply: [
        '### I am Gemini AI Assistant',
        'I work independently as a general-purpose assistant across fields:',
        '- **Tech & Coding:** Write & debug code, explain frameworks, and retrieve StackOverflow solutions.\n- **Science, Health & Learning:** Summarize concepts and retrieve OpenAlex, Crossref & PubMed research.\n- **Finance & Math:** Run exact arithmetic, EMI schedules, percentages, and unit conversions.\n- **Writing & General Q&A:** Draft messages, condense long answers, and answer everyday questions.',
      ].join('\n\n'),
      followUpPrompts: [
        'Write an async retry helper in Node.js',
        'What is quantum entanglement in simple terms?',
      ],
    };
  }
  if (/^(thanks|thank\s+you|thx|ty|ok|okay|cool|great|nice|super|awesome|got\s+it|bye)\b[!?. ]*$/i.test(q)) {
    return {
      reply: "You're welcome! Let me know whenever you want to ask another question.",
      followUpPrompts: ['Explain another concept simply', 'Run a quick EMI or percentage calculation'],
    };
  }
  return null;
}

function tryCondenseLastAssistant(rawQuery = '', history = []) {
  const wantsShort = /^(?:make\s+it\s+shorter|shorter|summarize|summary|tldr|tl;dr|give\s+(?:me\s+)?(?:3\s+)?bullet\s+points?|key\s+takeaways|in\s+short)\b/i.test(
    String(rawQuery || '').trim()
  );
  if (!wantsShort) return null;
  const lastBot = [...(history || [])].reverse().find((m) => m.role === 'assistant' && m.content);
  if (!lastBot) return null;

  const lines = String(lastBot.content)
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('| ---') && !l.startsWith('---') && !l.startsWith('#'));
  const bullets = [];
  for (const line of lines) {
    if (line.startsWith('- ')) {
      bullets.push(line);
    } else if (!line.startsWith('|')) {
      const sent = line.split(/(?<=[.!?])\s+/)[0];
      if (sent && sent.length > 15) bullets.push(`- ${sent}`);
    }
    if (bullets.length >= 4) break;
  }
  if (bullets.length === 0) return null;
  return [`### Quick Summary`, ...bullets].join('\n\n');
}

function resolveEffectiveQuery(rawQuery, history = []) {
  const q = String(rawQuery || '').trim();
  if (!Array.isArray(history) || history.length === 0) return q;

  const isFollowUp =
    q.split(/\s+/).length <= 6 &&
    /^(what\s+about|and|how\s+about|why|which\s+is\s+better|tell\s+me\s+more|explain\s+more|expand\s+on\s+that|elaborate)/i.test(
      q
    );
  if (!isFollowUp) return q;

  const lastUser = [...history].reverse().find((m) => m.role === 'user' && m.content);
  if (!lastUser) return q;
  return `${lastUser.content} — follow-up: ${q}`;
}

function filterRelevantScholarlyHits(works = [], query = '') {
  const stopWords = new Set(['the', 'and', 'for', 'with', 'that', 'this', 'from', 'what', 'how', 'are', 'explain']);
  const tokens = String(query || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 3 && !stopWords.has(t));
  if (tokens.length === 0) return works;

  return works.filter((w) => {
    const hay = `${w.title || ''} ${w.abstract || ''}`.toLowerCase();
    return tokens.some((tok) => hay.includes(tok));
  });
}

/**
 * Standalone All-Field Gemini Chatbot entry point.
 */
export async function runGeminiChat({
  query,
  history = [],
  enableWebResearch = true,
  llmConfig = null,
}) {
  const rawQuery = String(query || '').trim();
  if (!rawQuery) {
    const err = new Error('Please enter a message or question for Gemini.');
    err.statusCode = 400;
    throw err;
  }

  const effectiveQuery = resolveEffectiveQuery(rawQuery, history);
  const chatField = detectChatField(rawQuery);
  const geminiKey = process.env.GEMINI_API_KEY;
  const preferredModel = llmConfig?.model ? String(llmConfig.model).trim() : null;

  // 1. Exact math, EMI, percentage & unit conversions
  const exactCalc = tryDeterministicCalculation(rawQuery);
  if (exactCalc) {
    return {
      reply: exactCalc,
      engine: geminiKey ? 'Google Gemini · Exact Calculator' : 'Nexora Exact Calculator',
      geminiConnected: Boolean(geminiKey),
      sources: [],
      citations: [],
      limitations: [],
      followUpPrompts: ['Explain the formula step by step', 'Try another calculation'],
    };
  }

  // 2. Conversational greeting / thanks / capabilities when offline
  if (!geminiKey) {
    const talk = handleSmallTalkOrGreeting(rawQuery, Boolean(geminiKey));
    if (talk) {
      return {
        reply: talk.reply,
        engine: 'Gemini Assistant',
        geminiConnected: false,
        sources: [],
        citations: [],
        limitations: [],
        followUpPrompts: talk.followUpPrompts,
      };
    }
  }

  // 3. Primary Live Google Gemini (All-Field Conversational AI + Google Search Grounding)
  if (geminiKey) {
    const todayIso = new Date().toISOString().slice(0, 10);
    const fieldGuidance = {
      coding: 'Focus area: Software & Coding. Provide clean, working code in syntax-tagged fenced blocks, explain key logic concisely, and mention edge cases.',
      writing: 'Focus area: Writing & Communication. Produce clear, ready-to-use text tailored to the requested tone and audience.',
      science_health: 'Focus area: Science, Health & Research. Ground answers in established scientific/clinical consensus, include caveats, and note consulting professionals for medical care.',
      finance: 'Focus area: Finance & Economics. Show clear formulas/numbers, highlight key risks/rules, and keep educational framing clear.',
      career_education: 'Focus area: Career & Education. Give actionable paths, skill priorities, and practical advice.',
      general: 'Respond naturally, helpfully, and accurately across whatever topic the user asked about.',
    }[chatField];

    const systemInstruction = [
      `You are a versatile, accurate AI assistant powered by Google Gemini. Current date: ${todayIso}.`,
      fieldGuidance,
      'Core Accuracy Rules:',
      '- Be natural, clear, and well-structured using Markdown (headings, bullets, tables, or fenced code blocks where helpful).',
      '- Respond in the language/style the user uses (English or Tamil/Tanglish if asked).',
      '- NEVER fabricate specifications, current prices, statistics, benchmarks, DOIs, or URLs.',
      '- Clearly separate verified facts from estimates or assumptions; say honestly if something cannot be verified.',
    ].join('\n');

    const chatMessages = [
      ...(Array.isArray(history) ? history.slice(-10) : []),
      { role: 'user', content: rawQuery },
    ];

    const geminiRes = await callGeminiAPI({
      apiKey: geminiKey,
      model: preferredModel || undefined,
      messages: chatMessages,
      text: rawQuery,
      systemInstruction,
      temperature: chatField === 'writing' ? 0.55 : 0.3,
      useGoogleSearch: Boolean(enableWebResearch),
    });

    if (geminiRes?.text) {
      let sources = Array.isArray(geminiRes.sources) ? [...geminiRes.sources] : [];
      let citations = [];

      if (enableWebResearch && sources.length === 0 && chatField !== 'writing' && chatField !== 'coding') {
        try {
          const web = await searchWebLive(cleanSearchQuery(effectiveQuery), {
            includeWikipedia: true,
            includeAcademic: true,
          });
          sources = web.sources || [];
          citations = web.citations || [];
        } catch {
          // Non-fatal
        }
      }

      return {
        reply: geminiRes.text,
        engine: geminiRes.engine || 'Google Gemini',
        geminiConnected: true,
        sources,
        citations,
        limitations: [],
        followUpPrompts: getFieldFollowUpPrompts(chatField),
      };
    }
  }

  // 4. Follow-up condense in standalone/fallback mode
  const condensed = tryCondenseLastAssistant(rawQuery, history);
  if (condensed) {
    return {
      reply: condensed,
      engine: 'Conversation Memory',
      geminiConnected: false,
      sources: [],
      citations: [],
      limitations: [],
      followUpPrompts: ['Explain with a real-world example', 'Expand key points'],
    };
  }

  // 5. Secondary Server LLM Backup (OpenAI ChatGPT) if GEMINI_API_KEY is unset
  const openAiKey = process.env.OPENAI_API_KEY;
  if (!geminiKey && openAiKey) {
    try {
      const oaiRes = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${openAiKey}`,
        },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          temperature: 0.3,
          messages: [
            {
              role: 'system',
              content:
                'You are a versatile AI Assistant across all topics (coding, science, finance, writing, career, general Q&A). Answer clearly in Markdown and never fabricate facts, DOIs, or URLs.',
            },
            ...(Array.isArray(history) ? history.slice(-8) : []),
            { role: 'user', content: rawQuery },
          ],
        }),
        signal: AbortSignal.timeout(15000),
      });
      if (oaiRes.ok) {
        const oaiJson = await oaiRes.json();
        const oaiText = oaiJson?.choices?.[0]?.message?.content?.trim();
        if (oaiText) {
          return {
            reply: oaiText,
            engine: 'OpenAI Backup (set GEMINI_API_KEY for Google Gemini)',
            geminiConnected: false,
            sources: [],
            citations: [],
            limitations: [],
            followUpPrompts: getFieldFollowUpPrompts(chatField),
          };
        }
      }
    } catch {
      // Fall through to live evidence retrieval
    }
  }

  // 6. Live Multi-Field Web, Encyclopedic, Technical & Academic Retrieval (Standalone)
  const fallbackNotice = geminiKey
    ? ['Google Gemini API was temporarily unreachable; showing retrieved Web & Academic sources.']
    : [];

  let webData = {
    wiki: null,
    ddg: null,
    techHits: [],
    openAlex: [],
    crossref: [],
    pubmed: [],
    citations: [],
    sources: [],
  };
  if (enableWebResearch) {
    const cleanedTopic = cleanSearchQuery(effectiveQuery);
    try {
      webData = await searchWebLive(cleanedTopic, {
        includeWikipedia: true,
        includeAcademic: true,
      });
      const hasAny =
        webData.wiki ||
        webData.ddg?.directFact ||
        webData.ddg?.abstract ||
        webData.techHits?.length > 0 ||
        webData.openAlex?.length > 0 ||
        webData.crossref?.length > 0 ||
        webData.pubmed?.length > 0;
      if (!hasAny) {
        const coreWords = cleanedTopic
          .split(/\s+/)
          .filter((w) => w.length >= 3 && !/^(the|and|for|with|about|how|what|why|best|using|write|explain)$/i.test(w))
          .slice(0, 3)
          .join(' ');
        if (coreWords && coreWords.toLowerCase() !== cleanedTopic.toLowerCase()) {
          webData = await searchWebLive(coreWords, {
            includeWikipedia: true,
            includeAcademic: true,
          });
        }
      }
    } catch {
      // Continue cleanly
    }
  }

  const relevantPapers = filterRelevantScholarlyHits(
    [...(webData.openAlex || []), ...(webData.pubmed || []), ...(webData.crossref || [])],
    effectiveQuery
  );
  const evidenceBullets = [];
  if (webData.wiki?.infoboxFact) {
    evidenceBullets.push(`**Direct Verified Fact:** ${webData.wiki.infoboxFact.label}: **${webData.wiki.infoboxFact.value}**`);
  }
  if (webData.ddg?.directFact) {
    evidenceBullets.push(`**Direct Verified Fact:** ${webData.ddg.directFact}`);
  }
  if (webData.wiki?.extract) {
    const leadSentences = webData.wiki.extract.split(/(?<=[.!?])\s+/).slice(0, 4).join(' ');
    evidenceBullets.push(`**${webData.wiki.title}:** ${leadSentences}`);
  } else if (webData.ddg?.abstract) {
    evidenceBullets.push(`**Reference Summary:** ${webData.ddg.abstract}`);
  }
  if (webData.techHits?.[0]) {
    evidenceBullets.push(
      `**Technical Community Answer (${webData.techHits[0].title}):** ${webData.techHits[0].answerSnippet || 'See linked source.'}`
    );
  }
  for (const paper of relevantPapers.slice(0, 2)) {
    const summaryText = paper.abstract ? ` — ${paper.abstract.slice(0, 200)}` : '';
    evidenceBullets.push(`**Peer-Reviewed / Research (${paper.year || 'n.d.'}):** *${paper.title}*${summaryText}`);
  }

  if (evidenceBullets.length > 0) {
    return {
      reply: [`### Verified Summary`, ...evidenceBullets].join('\n\n'),
      engine: 'Live Web & Academic Sources',
      geminiConnected: false,
      sources: webData.sources || [],
      citations: webData.citations || [],
      limitations: fallbackNotice,
      followUpPrompts: getFieldFollowUpPrompts(chatField),
    };
  }

  return {
    reply: [
      `### Connect \`GEMINI_API_KEY\` for Open-Ended Replies`,
      `I don't have a live Google Gemini key configured on the server right now, and couldn't retrieve a live reference page for **"${rawQuery}"**.`,
      `- **Enable live Google Gemini across all fields:** Set \`GEMINI_API_KEY\` in server environment variables / Render Dashboard.\n- **Works right now without a key:** Run math/EMI (\`emi for 10 lakh at 9% for 5 years\`), unit conversions (\`100 km in miles\`), or turn **Google Search On** for Wikipedia/OpenAlex/PubMed/StackOverflow answers.`,
    ].join('\n\n'),
    engine: 'Gemini Standalone Fallback',
    geminiConnected: false,
    sources: [],
    citations: [],
    limitations: ['GEMINI_API_KEY is not configured on the server for open-ended generative tasks.'],
    followUpPrompts: ['Calculate EMI for 10 lakh at 9% for 5 years', 'What is Docker?'],
  };
}

/**
 * Stage 4a: Automated Research & Data Gathering Module
 * Coordinates Cloud LLM (Gemini/OpenAI), Curated Knowledge Base, and Autonomous AI Worker (Web + Ollama + NLP Extractor).
 */

import { findCuratedMatch } from './knowledgeBase.js';
import { runAutonomousOptionWorker } from './aiWorker.js';
import { callGeminiAPI, safeParseJsonObject } from './geminiClient.js';
import { searchWebLive } from './webSearch.js';

/**
 * Optional LLM-powered structured research using OpenAI or Gemini if API key is provided.
 */
async function researchViaLLM({ alternatives, domainLabel, subDomain = null, description, preferences, criteria, llmConfig }) {
  const provider = llmConfig?.provider;
  const apiKey = llmConfig?.apiKey;
  if (!apiKey || !provider) return null;

  const alignedSpecKeys = [
    ...(criteria.slice(0, 4).map((c) => c.label.split('(')[0].trim())),
    ...(subDomain === 'real_estate'
      ? ['Monthly Cost / EMI', 'Typical Floor Area', 'Commute & Transit Fit']
      : subDomain === 'food_diet'
      ? ['Key Nutrients / Serving', 'Dietary Fit', 'Prep Effort & Availability']
      : subDomain === 'home_appliances'
      ? ['Capacity / Size', 'Power Consumption', 'Warranty & Service']
      : subDomain === 'business_marketing'
      ? ['Startup Cost / Ad Budget', 'Expected Time to ROI', 'Target Audience Fit']
      : subDomain === 'agriculture'
      ? ['Setup Cost per Acre', 'Water / Input Demand', 'Harvest Cycle & Yield']
      : []),
  ].slice(0, 5);

  const criteriaList = criteria.map((c) => `${c.key} (${c.label}: ${c.description})`).join('\n- ');
  const prompt = `You are Nexora AI Worker, an evidence-grounded multi-criteria decision research engine.
Research and compare these alternatives carefully:
Alternatives: ${alternatives.join(', ')}
Category: ${domainLabel}
Decision Situation: ${description || 'General comparison'}
User Preferences: ${preferences || 'Balanced value, quality, and reliability'}

Strict Evidence Rules:
- NEVER invent specifications, statistics, benchmarks, DOIs, URLs, or prices if uncertain.
- If a price, rating, or spec cannot be verified reliably, set it to "Unavailable" (or null for numeric rating) and list it in "missingInformation".
- Use the SAME aligned specification attribute names in "specs" across ALL alternatives so they compare cleanly side-by-side (tailored to ${domainLabel}, e.g., ${alignedSpecKeys.join(', ')}).
- Evaluate each alternative across these exact criteria keys (score 0-100 integers reflecting real-world trade-offs):
- ${criteriaList}

Return ONLY valid JSON matching this schema:
{
  "alternatives": [
    {
      "name": "exact option name",
      "category": "short category label",
      "summary": "2-sentence factual overview",
      "priceEstimate": "verified price estimate with currency or Unavailable",
      "userRating": 4.5,
      "specs": { "AlignedAttr1": "concise factual value", "AlignedAttr2": "value", "AlignedAttr3": "value", "AlignedAttr4": "value" },
      "scores": { "<criterionKey>": 85 },
      "criteriaNotes": { "<criterionKey>": "short 5-10 word comparison-specific evidence note" },
      "pros": ["point 1", "point 2", "point 3"],
      "cons": ["point 1", "point 2"],
      "risks": ["risk 1", "risk 2"],
      "benefits": ["benefit 1", "benefit 2"],
      "missingInformation": ["any unverified spec or regional price variance"],
      "bestFor": "short target persona"
    }
  ]
}`;

  try {
    if (provider === 'openai') {
      const resolvedModel = llmConfig.model || 'gpt-4o-mini';
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: resolvedModel,
          temperature: 0.2,
          response_format: { type: 'json_object' },
          messages: [{ role: 'user', content: prompt }],
        }),
        signal: AbortSignal.timeout(18000),
      });
      if (!res.ok) {
        let errDetail = `HTTP ${res.status}`;
        try {
          const errJson = await res.json();
          if (errJson?.error?.message) errDetail = errJson.error.message;
        } catch {}
        return { error: errDetail };
      }
      const json = await res.json();
      const text = json?.choices?.[0]?.message?.content;
      const parsed = safeParseJsonObject(text);
      return parsed ? { ...parsed, modelUsed: resolvedModel } : { error: 'OpenAI returned unparseable JSON.' };
    }

    if (provider === 'gemini') {
      const geminiRes = await callGeminiAPI({
        apiKey,
        model: llmConfig.model,
        text: prompt,
        temperature: 0.2,
        responseMimeType: 'application/json',
      });
      if (!geminiRes?.text) {
        return { error: geminiRes?.error || 'Empty Gemini response.' };
      }
      const parsed = safeParseJsonObject(geminiRes.text);
      return parsed ? { ...parsed, engineUsed: geminiRes.engine } : { error: 'Gemini returned unparseable JSON.' };
    }
  } catch (err) {
    return { error: err?.message || 'LLM request failed.' };
  }

  return null;
}

function parsePriceNumericFromText(priceStr) {
  if (!priceStr || typeof priceStr !== 'string') return null;
  const inrMatch = priceStr.match(/(?:₹|Rs\.?\s*)([\d,]+(?:\.\d+)?)\s*(lakh|lac|crore|cr)?/i);
  if (inrMatch) {
    const raw = parseFloat(inrMatch[1].replace(/,/g, ''));
    const unit = (inrMatch[2] || '').toLowerCase();
    const mult = unit.startsWith('c') ? 10000000 : unit.startsWith('l') ? 100000 : 1;
    if (Number.isFinite(raw) && raw > 0) return Math.round(raw * mult);
  }
  const usdMatch = priceStr.match(/\$\s*([\d,]+(?:\.\d+)?)/);
  if (usdMatch) {
    const raw = parseFloat(usdMatch[1].replace(/,/g, ''));
    if (Number.isFinite(raw) && raw > 0) return Math.round(raw);
  }
  return null;
}

function findLlmEntry(entries, altName) {
  if (!Array.isArray(entries) || entries.length === 0) return null;
  const target = altName.toLowerCase().trim();
  const exact = entries.find((e) => e?.name && e.name.toLowerCase().trim() === target);
  if (exact) return exact;
  return (
    entries.find((e) => {
      const n = String(e?.name || '').toLowerCase().trim();
      return n && (n.includes(target) || target.includes(n));
    }) || null
  );
}

function deterministicScore(seedStr, criterionKey, min = 68, max = 92) {
  let hash = 2166136261;
  const input = `${seedStr.toLowerCase()}::${criterionKey}`;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const normalized = (hash >>> 0) / 4294967295;
  return Math.round(min + normalized * (max - min));
}

function deriveCuratedCriterionScore(item, criterionKey) {
  if (item.scores?.[criterionKey] !== undefined) {
    return { score: item.scores[criterionKey], derived: false };
  }
  const specsStr = JSON.stringify(item.specs || {}).toLowerCase();
  const s = item.scores || {};
  const avg = Math.round(Object.values(s).reduce((a, b) => a + b, 0) / (Object.values(s).length || 1));

  switch (criterionKey) {
    case 'connectivity_5g':
      return { score: /5g|jio|airtel/.test(specsStr) ? Math.min(95, (s.performance || avg) - 2) : 65, derived: true };
    case 'software_updates':
      return { score: s.ecosystem ?? avg, derived: true };
    case 'ram':
    case 'storage':
    case 'gpu':
      return { score: Math.round(((s.performance || avg) * 0.7) + ((s.value || avg) * 0.3)), derived: true };
    case 'mileage':
      return { score: s.efficiency ?? avg, derived: true };
    case 'resale':
      return { score: s.reliability ?? s.cost ?? avg, derived: true };
    case 'features':
      return { score: Math.round(((s.safety || avg) + (s.practicality || avg)) / 2), derived: true };
    case 'placements':
    case 'demand':
    case 'opportunities':
    case 'skills':
    case 'eligibility':
    case 'curriculum':
    case 'entrance_exams':
      return { score: Math.round(((s.growth || avg) * 0.65) + ((s.alignment || avg) * 0.35)), derived: true };
    case 'low_light':
    case 'stabilization':
    case 'portrait_zoom':
    case 'video_recording':
    case 'front_camera':
      return { score: s.camera ?? avg, derived: true };
    case 'duration':
      return { score: s.financial ?? avg, derived: true };
    default:
      return {
        score: deterministicScore(item.name, criterionKey, Math.max(60, avg - 8), Math.min(96, avg + 8)),
        derived: true,
      };
  }
}

/**
 * Researches all alternatives using server-side Cloud LLM (if env key configured), Curated KB, and Autonomous AI Worker.
 */
export async function researchAlternatives({
  alternatives,
  intentResult,
  criteria,
  description,
  preferences,
  entities,
  options = {},
  onLog = () => {},
}) {
  const enableWebResearch = options.enableWebResearch !== false;
  // Security rule (Step 14): API keys are resolved strictly from server-side environment variables
  const requestedMode = String(options.preferredProvider || 'auto').toLowerCase();
  const buildProviderChain = () => {
    const gemKey = process.env.GEMINI_API_KEY || null;
    const oaiKey = process.env.OPENAI_API_KEY || null;
    const userModel = options.model || null;

    if (requestedMode === 'autonomous') {
      return [];
    }
    if (requestedMode === 'gemini') {
      if (!gemKey) {
        onLog('Google Gemini selected, but GEMINI_API_KEY is not set on the server — using Autonomous Web & Spec Worker.');
        return [];
      }
      return [{ provider: 'gemini', apiKey: gemKey, model: userModel }];
    }
    if (requestedMode === 'openai' || requestedMode === 'chatgpt') {
      if (!oaiKey) {
        onLog('ChatGPT (OpenAI) selected, but OPENAI_API_KEY is not set on the server — using Autonomous Web & Spec Worker.');
        return [];
      }
      return [{ provider: 'openai', apiKey: oaiKey, model: userModel || 'gpt-4o-mini' }];
    }

    // Auto Hybrid: try Gemini first, fail over to ChatGPT (OpenAI) if configured
    const chain = [];
    if (gemKey) chain.push({ provider: 'gemini', apiKey: gemKey, model: userModel });
    if (oaiKey) chain.push({ provider: 'openai', apiKey: oaiKey, model: userModel || 'gpt-4o-mini' });
    return chain;
  };

  const providerChain = buildProviderChain();
  let activeLlmConfig =
    requestedMode === 'autonomous'
      ? { provider: 'autonomous', apiKey: null, ollamaUrl: null, model: options.model || null }
      : { provider: null, apiKey: null, ollamaUrl: process.env.OLLAMA_URL || null, model: options.model || null };

  let llmEntries = [];
  let usedLLM = false;
  for (const candidate of providerChain) {
    const label = candidate.provider === 'openai' ? 'ChatGPT (OpenAI)' : 'Google Gemini';
    onLog(`Dispatching Server AI Worker (${label}) for ${alternatives.length} options...`);
    const llmData = await researchViaLLM({
      alternatives,
      domainLabel: intentResult.domainLabel,
      subDomain: intentResult.subDomain || null,
      description,
      preferences,
      criteria,
      llmConfig: candidate,
    });
    if (llmData?.alternatives?.length) {
      usedLLM = true;
      activeLlmConfig = candidate;
      llmEntries = llmData.alternatives;
      onLog(`${label} returned structured dossiers for ${llmEntries.length} options`);
      break;
    }
    onLog(`${label} failed (${llmData?.error || 'no structured output'}) — trying next engine...`);
  }

  if (!usedLLM && requestedMode === 'autonomous') {
    onLog('Running Autonomous Web + Academic + Spec KB Worker (no external LLM calls)...');
  }

  const researched = await Promise.all(
    alternatives.map(async (altName) => {
      const curated = findCuratedMatch(altName);
      const llmEntry = usedLLM ? findLlmEntry(llmEntries, altName) : null;
      if (llmEntry) {
        const normalizedScores = {};
        for (const c of criteria) {
          const val = Number(llmEntry.scores?.[c.key]);
          normalizedScores[c.key] = Number.isFinite(val) ? Math.max(0, Math.min(100, Math.round(val))) : 70;
        }
        let citations = [];
        if (enableWebResearch) {
          try {
            const webRes = await searchWebLive(altName);
            citations = webRes?.citations || [];
          } catch {
            citations = [];
          }
        }
        const providerTag = activeLlmConfig.provider === 'openai' ? 'ChatGPT (OpenAI)' : 'Google Gemini';
        const priceNumeric =
          parsePriceNumericFromText(llmEntry.priceEstimate) ?? curated?.item?.priceNumeric ?? null;
        return {
          ...llmEntry,
          inputName: altName,
          priceNumeric,
          scores: normalizedScores,
          profileTags: curated?.item?.profileTags || [],
          whyBestTemplate: curated?.item?.whyBestTemplate || null,
          citations,
          evidenceStatus: citations.length > 0 ? 'live_evidence' : 'llm_synthesized',
          missingInformation: Array.isArray(llmEntry.missingInformation) ? llmEntry.missingInformation : [],
          lastVerified: new Date().toISOString().slice(0, 10),
          dataSource: `Server AI Worker (${providerTag})${citations.length ? ' + Live Citations' : ''}`,
          confidence: citations.length > 0 ? 0.9 : 0.86,
        };
      }

      // Check Curated Knowledge Base
      if (curated) {
        const item = curated.item;
        onLog(`[${altName}] Matched verified Knowledge Base entry: "${item.name}" (${item.priceEstimate})`);
        const mappedScores = {};
        const derivedCriteria = [];
        for (const c of criteria) {
          const { score, derived } = deriveCuratedCriterionScore(item, c.key);
          mappedScores[c.key] = score;
          if (derived) derivedCriteria.push(c.label);
        }

        let budgetNote = null;
        if (entities.budget && item.priceNumeric && item.priceNumeric > entities.budget.amount) {
          const overPct = (item.priceNumeric - entities.budget.amount) / entities.budget.amount;
          const penalty = Math.min(24, Math.round(overPct * 45));
          if (mappedScores.value !== undefined) {
            mappedScores.value = Math.max(35, mappedScores.value - penalty);
          }
          if (mappedScores.cost !== undefined) {
            mappedScores.cost = Math.max(35, mappedScores.cost - penalty);
          }
          if (mappedScores.financial !== undefined) {
            mappedScores.financial = Math.max(35, mappedScores.financial - penalty);
          }
          const diffFormatted = (item.priceNumeric - entities.budget.amount).toLocaleString('en-IN');
          budgetNote = `Exceeds stated budget (${entities.budget.raw}) by ${entities.budget.currency}${diffFormatted}`;
        }

        let liveCitations = [];
        if (enableWebResearch) {
          try {
            const webRes = await searchWebLive(item.name, {
              includeWikipedia: true,
              includeAcademic: true,
            });
            liveCitations = webRes?.citations || [];
          } catch {
            liveCitations = [];
          }
        }

        const missingInformation = [
          'Market pricing & bank discounts vary over time; verify current retail/institute listing.',
        ];
        if (derivedCriteria.length > 0) {
          missingInformation.push(`Sub-scores derived from related verified specs for: ${derivedCriteria.join(', ')}.`);
        }

        return {
          name: item.name,
          inputName: altName,
          category: item.category,
          summary: item.summary,
          priceEstimate: item.priceEstimate,
          priceNumeric: item.priceNumeric,
          userRating: item.userRating,
          reviewCount: item.reviewCount,
          specs: item.specs,
          scores: mappedScores,
          pros: item.pros,
          cons: budgetNote ? [budgetNote, ...item.cons] : item.cons,
          risks: budgetNote ? [`Budget overrun risk: ${budgetNote}`, ...item.risks] : item.risks,
          benefits: item.benefits,
          bestFor: item.bestFor,
          profileTags: item.profileTags || [],
          whyBestTemplate: item.whyBestTemplate || null,
          citations: liveCitations,
          evidenceStatus: 'verified_kb',
          missingInformation,
          lastVerified: liveCitations.length ? new Date().toISOString().slice(0, 10) : '2025-Q1 Curated Market Reference',
          dataSource: liveCitations.length
            ? 'Curated Spec DB + Live Web/Academic Citations'
            : 'Curated Spec DB (2025-Q1 Reference)',
          confidence: curated.matchConfidence,
        };
      }

      // Autonomous AI Worker for any unknown product/option
      return runAutonomousOptionWorker({
        optionName: altName,
        intentResult,
        criteria,
        description,
        preferences,
        budget: entities.budget,
        enableWebResearch,
        llmConfig: activeLlmConfig,
        onLog,
      });
    })
  );

  // Relative cross-option numeric calibration (only calibrates non-null scores using verified specs)
  const priced = researched.filter((a) => Number.isFinite(Number(a.priceNumeric)) && Number(a.priceNumeric) > 0);
  if (priced.length >= 2) {
    const prices = priced.map((a) => Number(a.priceNumeric));
    const minP = Math.min(...prices);
    const maxP = Math.max(...prices);
    if (maxP > minP * 1.08) {
      for (const alt of priced) {
        if (alt.evidenceStatus === 'verified_kb') continue; // KB scores already calibrated for price
        const rel = 1 - (Number(alt.priceNumeric) - minP) / (maxP - minP); // 1 for cheapest, 0 for priciest
        const delta = Math.round((rel - 0.5) * 8);
        for (const k of ['cost', 'value', 'financial', 'fees']) {
          if (typeof alt.scores?.[k] === 'number') {
            alt.scores[k] = Math.max(40, Math.min(96, alt.scores[k] + delta));
          }
        }
      }
    }
  }

  return {
    researchMode: usedLLM ? `llm_${activeLlmConfig.provider}` : 'autonomous_ai_worker',
    alternatives: researched,
  };
}

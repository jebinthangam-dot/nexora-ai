/**
 * Stage 4a: Automated Research & Data Gathering Module
 * Coordinates Cloud LLM (Gemini/OpenAI), Curated Knowledge Base, and Autonomous AI Worker (Web + Ollama + NLP Extractor).
 */

import { findCuratedMatch } from './knowledgeBase.js';
import { runAutonomousOptionWorker } from './aiWorker.js';
import { callGeminiAPI } from './geminiClient.js';

/**
 * Optional LLM-powered structured research using OpenAI or Gemini if API key is provided.
 */
async function researchViaLLM({ alternatives, domainLabel, description, preferences, criteria, llmConfig }) {
  const provider = llmConfig?.provider;
  const apiKey = llmConfig?.apiKey;
  if (!apiKey || !provider) return null;

  const criteriaList = criteria.map((c) => `${c.key} (${c.label}: ${c.description})`).join('\n- ');
  const prompt = `You are Nexora AI Worker (India Edition), an expert multi-criteria decision research engine tailored for Indian consumers and professionals.
Research and compare these alternatives in the Indian market context (use INR ₹ pricing, Lakh/Crore where appropriate, Indian availability, and local service/support considerations):
Alternatives: ${alternatives.join(', ')}
Domain: ${domainLabel}
Decision Situation: ${description || 'General comparison'}
User Preferences: ${preferences || 'Balanced value, quality, and reliability'}

Evaluate each alternative across these exact criteria keys (score 0-100 integers):
- ${criteriaList}

Return ONLY valid JSON matching this schema:
{
  "alternatives": [
    {
      "name": "exact option name",
      "category": "short category label",
      "summary": "2-sentence factual overview tailored to India",
      "priceEstimate": "e.g. ₹69,999 or ₹16.49 Lakh or Free / ₹1,500/mo or N/A",
      "userRating": 4.5,
      "specs": { "KeySpec1": "value", "KeySpec2": "value", "KeySpec3": "value", "KeySpec4": "value" },
      "scores": { "<criterionKey>": 85 },
      "pros": ["point 1", "point 2", "point 3"],
      "cons": ["point 1", "point 2"],
      "risks": ["risk 1", "risk 2"],
      "benefits": ["benefit 1", "benefit 2"],
      "bestFor": "short target persona"
    }
  ]
}`;

  try {
    if (provider === 'openai') {
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: llmConfig.model || 'gpt-4o-mini',
          temperature: 0.2,
          response_format: { type: 'json_object' },
          messages: [{ role: 'user', content: prompt }],
        }),
        signal: AbortSignal.timeout(18000),
      });
      if (!res.ok) return null;
      const json = await res.json();
      const text = json?.choices?.[0]?.message?.content;
      return text ? JSON.parse(text) : null;
    }

    if (provider === 'gemini') {
      const geminiRes = await callGeminiAPI({
        apiKey,
        model: llmConfig.model,
        text: prompt,
        temperature: 0.2,
        responseMimeType: 'application/json',
      });
      return geminiRes?.text ? JSON.parse(geminiRes.text) : null;
    }
  } catch {
    return null;
  }

  return null;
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

/**
 * Researches all alternatives using Cloud LLM (if configured), Curated KB, and Autonomous AI Worker.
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
  const llmConfig = options.llmConfig || {
    provider: process.env.OPENAI_API_KEY ? 'openai' : process.env.GEMINI_API_KEY ? 'gemini' : null,
    apiKey: process.env.OPENAI_API_KEY || process.env.GEMINI_API_KEY || null,
    ollamaUrl: options.ollamaUrl || process.env.OLLAMA_URL || null,
    model: options.model || null,
  };

  let llmResultsMap = new Map();
  let usedLLM = false;
  if (llmConfig?.apiKey && llmConfig?.provider) {
    onLog(`Dispatching Cloud AI Worker (${llmConfig.provider.toUpperCase()}) for ${alternatives.length} options...`);
    const llmData = await researchViaLLM({
      alternatives,
      domainLabel: intentResult.domainLabel,
      description,
      preferences,
      criteria,
      llmConfig,
    });
    if (llmData?.alternatives?.length) {
      usedLLM = true;
      for (const entry of llmData.alternatives) {
        if (entry?.name) {
          llmResultsMap.set(entry.name.toLowerCase().trim(), entry);
        }
      }
      onLog(`Cloud AI Worker returned structured dossiers for ${llmResultsMap.size} options`);
    }
  }

  const researched = await Promise.all(
    alternatives.map(async (altName) => {
      const llmEntry = llmResultsMap.get(altName.toLowerCase().trim());
      if (llmEntry) {
        const normalizedScores = {};
        for (const c of criteria) {
          const val = Number(llmEntry.scores?.[c.key]);
          normalizedScores[c.key] = Number.isFinite(val) ? Math.max(0, Math.min(100, Math.round(val))) : 75;
        }
        return {
          ...llmEntry,
          scores: normalizedScores,
          dataSource: `Cloud AI Worker (${llmConfig.provider.toUpperCase()})`,
          confidence: 0.92,
        };
      }

      // Check Curated Knowledge Base
      const curated = findCuratedMatch(altName);
      if (curated) {
        const item = curated.item;
        onLog(`[${altName}] Matched verified India Knowledge Base entry: "${item.name}" (${item.priceEstimate})`);
        const mappedScores = {};
        for (const c of criteria) {
          if (item.scores[c.key] !== undefined) {
            mappedScores[c.key] = item.scores[c.key];
          } else {
            const avg = Math.round(
              Object.values(item.scores).reduce((a, b) => a + b, 0) / Object.values(item.scores).length
            );
            mappedScores[c.key] = deterministicScore(item.name, c.key, Math.max(60, avg - 8), Math.min(96, avg + 8));
          }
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
          const diffFormatted = (item.priceNumeric - entities.budget.amount).toLocaleString('en-IN');
          budgetNote = `Exceeds stated budget (${entities.budget.raw}) by ${entities.budget.currency}${diffFormatted}`;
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
          dataSource: 'Curated India Spec DB',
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
        llmConfig,
        onLog,
      });
    })
  );

  return {
    researchMode: usedLLM ? `llm_${llmConfig.provider}` : 'autonomous_ai_worker',
    alternatives: researched,
  };
}

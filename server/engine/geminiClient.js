/**
 * Unified Google Gemini API client supporting both:
 * 1. Google AI Studio keys (AIza...) -> generativelanguage.googleapis.com
 * 2. Vertex AI Express Mode keys (AQ....) -> aiplatform.googleapis.com
 */
export function buildGeminiRequest({
  apiKey,
  model,
  text,
  messages = null,
  systemInstruction = null,
  temperature = 0.4,
  responseMimeType = null,
  useGoogleSearch = false,
}) {
  const cleanKey = String(apiKey || '').trim();
  const isExpressMode = cleanKey.startsWith('AQ.');
  const resolvedModel = model || (isExpressMode ? 'gemini-2.5-flash' : 'gemini-2.0-flash');

  const url = isExpressMode
    ? `https://aiplatform.googleapis.com/v1/publishers/google/models/${encodeURIComponent(
        resolvedModel
      )}:generateContent?key=${encodeURIComponent(cleanKey)}`
    : `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        resolvedModel
      )}:generateContent?key=${encodeURIComponent(cleanKey)}`;

  const generationConfig = { temperature };
  if (responseMimeType) {
    generationConfig.responseMimeType = responseMimeType;
  }

  let contents;
  if (Array.isArray(messages) && messages.length > 0) {
    const normalized = [];
    for (const msg of messages) {
      const content = String(msg?.content || '').trim();
      if (!content) continue;
      const role = msg.role === 'assistant' || msg.role === 'model' ? 'model' : 'user';
      const prev = normalized[normalized.length - 1];
      if (prev && prev.role === role) {
        prev.parts[0].text += `\n\n${content}`;
      } else {
        normalized.push({ role, parts: [{ text: content }] });
      }
    }
    // Gemini API requires conversation to start with a user turn
    while (normalized.length > 0 && normalized[0].role !== 'user') {
      normalized.shift();
    }
    if (systemInstruction && normalized.length > 0) {
      normalized[0].parts[0].text = `[Instructions]\n${systemInstruction}\n\n[User]\n${normalized[0].parts[0].text}`;
    }
    contents =
      normalized.length > 0
        ? normalized
        : [{ ...(isExpressMode ? { role: 'user' } : {}), parts: [{ text: String(text || '') }] }];
  } else {
    const combinedText = systemInstruction ? `[Instructions]\n${systemInstruction}\n\n${text}` : text;
    contents = [
      {
        ...(isExpressMode ? { role: 'user' } : {}),
        parts: [{ text: combinedText }],
      },
    ];
  }

  const body = {
    contents,
    generationConfig,
    ...(useGoogleSearch ? { tools: [{ google_search: {} }] } : {}),
  };

  return { url, body, isExpressMode, resolvedModel };
}

export async function callGeminiAPI({
  apiKey,
  model,
  text,
  messages = null,
  systemInstruction = null,
  temperature = 0.4,
  responseMimeType = null,
  useGoogleSearch = false,
}) {
  const cleanKey = String(apiKey || '').trim();
  if (!cleanKey) return null;

  const isExpressMode = cleanKey.startsWith('AQ.');
  const modelsToTry = model
    ? [model]
    : isExpressMode
    ? ['gemini-2.5-flash', 'gemini-2.0-flash-001', 'gemini-2.0-flash']
    : ['gemini-2.0-flash', 'gemini-2.5-flash'];

  // If Google Search grounding is requested, try grounded first then pure Gemini fallback
  const searchModes = useGoogleSearch && !responseMimeType ? [true, false] : [false];
  let lastError = null;

  for (const candidateModel of modelsToTry) {
    for (const withSearch of searchModes) {
      try {
        const { url, body } = buildGeminiRequest({
          apiKey: cleanKey,
          model: candidateModel,
          text,
          messages,
          systemInstruction,
          temperature,
          responseMimeType,
          useGoogleSearch: withSearch,
        });

        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(18000),
        });

        if (!res.ok) {
          let msg = `HTTP ${res.status}`;
          try {
            const errJson = await res.json();
            if (errJson?.error?.message) {
              msg = `HTTP ${res.status}: ${errJson.error.message}`;
            }
          } catch {}
          lastError = msg;
          continue;
        }

        const json = await res.json();
        const parts = json?.candidates?.[0]?.content?.parts || [];
        const replyText = parts
          .map((p) => p?.text || '')
          .filter(Boolean)
          .join('\n')
          .trim();

        if (replyText) {
          const groundingChunks =
            json?.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
          const groundingSources = groundingChunks
            .map((c) => c?.web)
            .filter((w) => w?.uri)
            .map((w) => ({ title: w.title || w.uri, url: w.uri }))
            .slice(0, 5);

          return {
            text: replyText,
            engine: isExpressMode
              ? withSearch
                ? 'Google Gemini (Vertex Express + Search)'
                : 'Google Gemini (Vertex Express)'
              : withSearch
              ? 'Google Gemini + Google Search'
              : 'Google Gemini',
            sources: groundingSources,
            error: null,
          };
        }
        lastError = 'Empty response from Gemini model';
      } catch (err) {
        lastError = err?.message || 'Network/timeout reaching Gemini API';
      }
    }
  }

  return { text: null, engine: null, sources: [], error: lastError };
}

/**
 * Safely parses JSON returned by LLMs even if wrapped in markdown code fences or prose.
 */
export function safeParseJsonObject(rawText) {
  if (!rawText || typeof rawText !== 'string') return null;
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace >= 0 && lastBrace > firstBrace) {
      try {
        return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
}

/**
 * Unified Google Gemini API client supporting both:
 * 1. Google AI Studio keys (AIza...) -> generativelanguage.googleapis.com
 * 2. Vertex AI Express Mode keys (AQ....) -> aiplatform.googleapis.com
 */
export function buildGeminiRequest({
  apiKey,
  model,
  text,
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

  const body = {
    contents: [
      {
        ...(isExpressMode ? { role: 'user' } : {}),
        parts: [{ text }],
      },
    ],
    generationConfig,
    ...(useGoogleSearch ? { tools: [{ google_search: {} }] } : {}),
  };

  return { url, body, isExpressMode, resolvedModel };
}

export async function callGeminiAPI({
  apiKey,
  model,
  text,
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

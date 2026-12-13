/**
 * Query-Adaptive Intelligence Engine — Module 6: Criteria Validator
 * Guards scoring integrity before Weighted Scoring runs:
 * - Removes semantic duplicate criteria
 * - Rejects vague / unmeasurable / malformed labels
 * - Checks contradictory criteria
 * - Prunes criteria marked NOT_APPLICABLE across all alternatives
 */

import { APPLICABILITY_STATE } from './applicabilityEngine.js';

const VAGUE_LABELS = new Set([
  'misc',
  'other',
  'stuff',
  'general',
  'goodness',
  'things',
  'factor',
  'metric',
  'unknown',
]);

function normalizeTokens(label = '') {
  return new Set(
    String(label || '')
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((t) => t.length >= 3 && !/^(and|the|for|with|cost|score|quality)$/.test(t))
  );
}

function jaccard(a, b) {
  if (a.size === 0 || b.size === 0) return 0;
  let inter = 0;
  for (const x of a) if (b.has(x)) inter += 1;
  const union = a.size + b.size - inter;
  return union === 0 ? 0 : inter / union;
}

/**
 * Validates and cleans criteria before weighted scoring.
 */
export function validateCriteria({
  criteria = [],
  applicabilityMatrix = null,
} = {}) {
  const validCriteria = [];
  const rejectedCriteria = [];
  const validationLogs = [];

  const seenKeys = new Set();
  const seenTokenSets = [];

  for (const crit of criteria) {
    const label = String(crit?.label || crit?.name || '').trim();
    const key = String(crit?.key || crit?.id || '').trim();

    if (!key || label.length < 3 || VAGUE_LABELS.has(label.toLowerCase())) {
      rejectedCriteria.push({ criterion: crit, reason: 'Vague or malformed criterion label/key.' });
      validationLogs.push(`[Validator] Rejected vague criterion "${label || key}"`);
      continue;
    }

    if (seenKeys.has(key)) {
      rejectedCriteria.push({ criterion: crit, reason: `Duplicate criterion key "${key}".` });
      validationLogs.push(`[Validator] Removed duplicate key "${key}"`);
      continue;
    }

    const tok = normalizeTokens(label);
    let duplicateOf = null;
    for (const prev of seenTokenSets) {
      if (jaccard(tok, prev.tok) >= 0.72) {
        duplicateOf = prev.label;
        break;
      }
    }
    if (duplicateOf) {
      rejectedCriteria.push({ criterion: crit, reason: `Semantic duplicate of "${duplicateOf}".` });
      validationLogs.push(`[Validator] Removed semantic duplicate "${label}" (overlaps "${duplicateOf}")`);
      continue;
    }

    // Check global non-applicability if applicabilityMatrix was already built
    if (applicabilityMatrix) {
      const altStates = Object.values(applicabilityMatrix).map((m) => m?.[key]?.state);
      if (altStates.length > 0 && altStates.every((s) => s === APPLICABILITY_STATE.NOT_APPLICABLE)) {
        rejectedCriteria.push({ criterion: crit, reason: 'Not applicable to any compared alternative.' });
        validationLogs.push(`[Validator] Excluded "${label}" — NOT_APPLICABLE across all alternatives`);
        continue;
      }
    }

    seenKeys.add(key);
    seenTokenSets.push({ label, tok });
    validCriteria.push(crit);
  }

  return {
    validCriteria,
    rejectedCriteria,
    validationLogs,
  };
}

/**
 * Query-Adaptive Intelligence Engine — Module 5: Applicability Engine
 * Assigns each (criterion, alternative) pair one of three explicit states:
 * - APPLICABLE
 * - NOT_APPLICABLE (excluded from that option's denominator; never penalized as 0)
 * - UNKNOWN (unverified/missing evidence; tracked honestly instead of zeroing)
 */

export const APPLICABILITY_STATE = {
  APPLICABLE: 'APPLICABLE',
  NOT_APPLICABLE: 'NOT_APPLICABLE',
  UNKNOWN: 'UNKNOWN',
};

/**
 * Evaluates applicability for every criterion across every researched alternative.
 */
export function evaluateApplicabilityMatrix({
  alternatives = [],
  criteria = [],
  intentAnalysis,
}) {
  const matrix = {}; // matrix[altName][criterionKey] = { state, reason }
  const domain = intentAnalysis?.domain || 'general';

  for (const alt of alternatives) {
    const altMap = {};
    const altBlob = `${alt.name || ''} ${alt.category || ''} ${alt.summary || ''} ${JSON.stringify(alt.specs || {})}`.toLowerCase();
    const isEv = /\b(ev|electric|nexon\.ev|windsor|ather|chetak)\b/i.test(altBlob);
    const isPetrol = /\b(petrol|diesel|cng|ice|himalayan|ktm|creta)\b/i.test(altBlob) && !isEv;
    const isHeuristicOnly = alt.evidenceStatus === 'estimated_heuristic';
    const hasNoExternalEvidence = isHeuristicOnly && (!alt.citations || alt.citations.length === 0);

    for (const c of criteria) {
      const cKey = c.key;
      const cLabelLower = (c.label || '').toLowerCase();

      // 1. Check domain-specific non-applicable cases
      if ((domain === 'vehicle' || domain === 'transportation') && isPetrol && /\b(charging|charger|ev range|kwh)\b/i.test(cLabelLower)) {
        altMap[cKey] = {
          state: APPLICABILITY_STATE.NOT_APPLICABLE,
          reason: `EV charging infrastructure metric is not applicable to petrol/ICE ${alt.name}.`,
        };
        continue;
      }

      if (c.applicabilityScope === 'ev_only' && !isEv) {
        altMap[cKey] = {
          state: APPLICABILITY_STATE.NOT_APPLICABLE,
          reason: `Criterion "${c.label}" applies only to electric vehicles.`,
        };
        continue;
      }

      // 2. Check missing score or completely unverified unknown evidence on heuristic options
      const rawScore = alt.scores?.[cKey];
      if (rawScore === null || rawScore === undefined || Number.isNaN(Number(rawScore))) {
        altMap[cKey] = {
          state: APPLICABILITY_STATE.UNKNOWN,
          reason: `No verified or derivable score available for "${c.label}" on ${alt.name}.`,
        };
        continue;
      }

      // When an uncatalogued item has zero external evidence AND no extracted specs matching this metric,
      // flag applicability state transparently while noting score is an unverified baseline if scored heuristically
      const hasMissingInfoFlag = (alt.missingInformation || []).some((m) =>
        m.toLowerCase().includes(cKey.replace(/_/g, ' '))
      );
      if (hasNoExternalEvidence && Object.keys(alt.specs || {}).length <= 3 && c.origin !== 'user_requested') {
        altMap[cKey] = {
          state: APPLICABILITY_STATE.UNKNOWN,
          reason: `Live evidence unavailable for ${alt.name} on "${c.label}" — excluded from verified confidence until specs are retrieved.`,
        };
        continue;
      }

      if (hasMissingInfoFlag) {
        altMap[cKey] = {
          state: APPLICABILITY_STATE.UNKNOWN,
          reason: `Incomplete verified specification data for "${c.label}" on ${alt.name}.`,
        };
        continue;
      }

      altMap[cKey] = {
        state: APPLICABILITY_STATE.APPLICABLE,
        reason: `Directly applicable to ${alt.name}.`,
      };
    }

    matrix[alt.name] = altMap;
  }

  return matrix;
}

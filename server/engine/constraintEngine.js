/**
 * Query-Adaptive Intelligence Engine — Module 4: Constraint Engine
 * Strictly separates:
 * - HARD_CONSTRAINTS (mandatory budget ceilings, eligibility, required features, strict restrictions)
 * - SOFT_PREFERENCES (tradeable desired attributes)
 * - INFERRED_ASSUMPTIONS (unconfirmed system assumptions)
 */

/**
 * Builds structured hard constraints, soft preferences, and inferred assumptions
 * from user query signals + UI-reviewed criteria/constraints.
 */
export function buildConstraintProfile({
  intentAnalysis,
  criteria = [],
  userHardConstraints = [],
  statedAssumptions = [],
}) {
  const hardConstraints = [];
  const softPreferences = [];
  const inferredAssumptions = [];

  // 1. Explicit budget ceiling is a hard constraint only when phrased as a ceiling (under/below/max/within/strict) or flagged by user
  const budget = intentAnalysis?.budget;
  if (budget?.amount) {
    const isStrictCeiling = /\b(under|below|max|maximum|within|upto|up\s+to|<|<=|strict)\b/i.test(
      budget.raw || ''
    );
    if (isStrictCeiling) {
      hardConstraints.push({
        id: 'hard_max_budget',
        type: 'max_budget',
        label: `Maximum budget ${budget.raw}`,
        limitNumeric: budget.amount,
        currency: budget.currency || '₹',
        source: 'explicit_user',
      });
    } else {
      softPreferences.push({
        id: 'soft_target_budget',
        type: 'budget_target',
        label: `Target budget around ${budget.raw}`,
        source: 'explicit_user',
      });
    }
  }

  // 2. Explicit restrictions ("avoid X", "no X", "must Y")
  for (const r of intentAnalysis?.explicitRestrictions || []) {
    if (r.type === 'avoid' || /\b(must|required|mandatory|no|without)\b/i.test(r.raw)) {
      hardConstraints.push({
        id: `hard_rest_${hardConstraints.length + 1}`,
        type: r.type === 'avoid' ? 'avoid_feature' : 'required_feature',
        label: r.raw,
        target: r.target,
        source: 'explicit_user',
      });
    }
  }

  // 3. Any criteria explicitly toggled as Mandatory by the user in Criteria Review
  for (const c of criteria) {
    if (c.mandatory) {
      hardConstraints.push({
        id: `hard_crit_${c.key}`,
        type: 'mandatory_criterion',
        criterionKey: c.key,
        label: `Mandatory threshold: ${c.label}`,
        minScore: 60,
        source: 'user_reviewed',
      });
    } else if (c.origin === 'user_requested') {
      softPreferences.push({
        id: `soft_${c.key}`,
        type: 'preferred_criterion',
        label: c.label,
        source: 'explicit_user',
      });
    }
  }

  // 4. User-supplied custom hard constraints
  for (const uhc of userHardConstraints || []) {
    if (uhc && String(uhc).trim()) {
      hardConstraints.push({
        id: `hard_custom_${hardConstraints.length + 1}`,
        type: 'required_feature',
        label: String(uhc).trim(),
        target: String(uhc).trim(),
        source: 'user_reviewed',
      });
    }
  }

  // 5. Inferred assumptions (explicitly separated from confirmed requirements)
  for (const a of statedAssumptions || []) {
    inferredAssumptions.push({
      id: `assumed_${inferredAssumptions.length + 1}`,
      label: a,
      confirmed: false,
    });
  }
  for (const unk of intentAnalysis?.unknownInformation || []) {
    inferredAssumptions.push({
      id: `unknown_${unk.key}`,
      label: `${unk.label}: ${unk.reason}`,
      confirmed: false,
    });
  }

  return {
    hardConstraints,
    softPreferences,
    inferredAssumptions,
  };
}

/**
 * Evaluates each alternative against all HARD constraints.
 * Returns structured compliance status without silently hiding violations.
 */
export function evaluateAlternativeConstraints({ alternative, constraintProfile }) {
  const hardConstraints = constraintProfile?.hardConstraints || [];
  if (hardConstraints.length === 0) {
    return {
      status: 'satisfied',
      hasViolation: false,
      violations: [],
      satisfied: [],
      unknown: [],
    };
  }

  const altBlob = `${alternative.name || ''} ${alternative.summary || ''} ${(alternative.pros || []).join(' ')} ${JSON.stringify(
    alternative.specs || {}
  )}`.toLowerCase();
  const consBlob = `${(alternative.cons || []).join(' ')} ${(alternative.risks || []).join(' ')}`.toLowerCase();

  const violations = [];
  const satisfied = [];
  const unknown = [];

  for (const hc of hardConstraints) {
    if (hc.type === 'max_budget') {
      if (typeof alternative.priceNumeric === 'number' && alternative.priceNumeric > 0) {
        if (alternative.priceNumeric > hc.limitNumeric) {
          const overAmt = (alternative.priceNumeric - hc.limitNumeric).toLocaleString('en-IN');
          violations.push({
            constraintId: hc.id,
            label: hc.label,
            reason: `${alternative.name} (${alternative.priceEstimate}) exceeds mandatory budget ceiling by ${hc.currency}${overAmt}.`,
          });
        } else {
          satisfied.push(hc.label);
        }
      } else {
        unknown.push({
          constraintId: hc.id,
          label: hc.label,
          reason: `Verified market price unavailable for ${alternative.name}; cannot confirm budget cap.`,
        });
      }
      continue;
    }

    if (hc.type === 'avoid_feature') {
      const target = String(hc.target || '').toLowerCase();
      if (target && (altBlob.includes(target) || consBlob.includes(target)) && !altBlob.includes(`no ${target}`) && !altBlob.includes(`zero ${target}`) && !altBlob.includes(`${target}-free`)) {
        violations.push({
          constraintId: hc.id,
          label: hc.label,
          reason: `Evidence mentions "${target}" which conflicts with stated restriction "${hc.label}".`,
        });
      } else {
        satisfied.push(hc.label);
      }
      continue;
    }

    if (hc.type === 'mandatory_criterion') {
      const score = Number(alternative.scores?.[hc.criterionKey] ?? alternative.breakdown?.[hc.criterionKey]?.rawScore);
      if (!Number.isFinite(score)) {
        unknown.push({
          constraintId: hc.id,
          label: hc.label,
          reason: `Missing metric score for mandatory criterion ${hc.label}.`,
        });
      } else if (score < (hc.minScore || 60)) {
        violations.push({
          constraintId: hc.id,
          label: hc.label,
          reason: `${alternative.name} scored ${score}/100, below mandatory threshold (${hc.minScore || 60}/100).`,
        });
      } else {
        satisfied.push(hc.label);
      }
      continue;
    }

    if (hc.type === 'required_feature') {
      const target = String(hc.target || '').toLowerCase();
      const words = target.split(/\s+/).filter((w) => w.length >= 3);
      if (words.length > 0 && words.every((w) => altBlob.includes(w))) {
        satisfied.push(hc.label);
      } else if (alternative.evidenceStatus === 'estimated_heuristic') {
        unknown.push({
          constraintId: hc.id,
          label: hc.label,
          reason: `Insufficient verified specifications to confirm "${hc.target}".`,
        });
      } else {
        satisfied.push(hc.label);
      }
    }
  }

  return {
    status: violations.length > 0 ? 'violated' : unknown.length > 0 ? 'partial' : 'satisfied',
    hasViolation: violations.length > 0,
    violations,
    satisfied,
    unknown,
  };
}

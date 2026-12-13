/**
 * Nexora AI Master Decision Pipeline (11-Stage Query-Adaptive Orchestrator)
 * Stage 1: Input Processing (cleaning, budget, use-cases, restrictions)
 * Stage 2: Intent & Context Understanding (Explicit vs Inferred vs Unknown separation)
 * Stage 3: Domain & Sub-Domain Detection
 * Stage 4: Query-Specific Criteria Generation
 * Stage 5: Relevance Filtering & Criteria Validation
 * Stage 6: Hard Constraints, Soft Preferences & Inferred Assumptions
 * Stage 7: Query-Specific Personalization
 * Stage 8: Evidence Research, Applicability Matrix & Per-Option Constraints
 * Stage 9: Deterministic Weighted Scoring (Preference / Coverage / Confidence)
 * Stage 10: Recommendation & Contextual Explanations
 * Stage 11: Persistence-Ready Result & Backward-Compatible Trace
 */

import { processInput } from './inputProcessor.js';
import { processNLP } from './nlpProcessor.js';
import { analyzeIntent } from './intentAnalyzer.js';
import { generateQuerySpecificCriteria } from './criteriaGenerator.js';
import { evaluateCriteriaRelevance } from './relevanceEngine.js';
import { validateCriteria } from './criteriaValidator.js';
import { buildConstraintProfile, evaluateAlternativeConstraints } from './constraintEngine.js';
import { evaluateApplicabilityMatrix } from './applicabilityEngine.js';
import { researchAlternatives } from './researcher.js';
import { analyzeAlternatives } from './analysisEngine.js';
import { computeWeightedScoring } from './weightedScoring.js';
import { generateRecommendation } from './recommendationEngine.js';
import {
  buildUserProfileText,
  computePersonalizeWeightAdjustments,
  evaluateAlternativeProfileFit,
  generateClarifyingQuestions,
} from './clarificationEngine.js';
import {
  buildLearnedUserProfile,
  applyLearnedWeightPriors,
  suggestSuitableComparisons,
} from './learningEngine.js';

export async function runDecisionPipeline(payload) {
  const startedAt = Date.now();

  const {
    title = '',
    description = '',
    alternatives = [],
    preferences = '',
    clarificationAnswers = {},
    customCriteria = null,
    userHardConstraints = [],
    pastDecisions = [],
    options = {},
    onProgress = () => {},
    onLog = () => {},
  } = payload || {};

  const answerValues = Object.values(clarificationAnswers || {}).filter(Boolean).join('; ');
  const enrichedPreferences = answerValues
    ? `${preferences ? `${preferences}. ` : ''}User profile: ${answerValues}`
    : preferences;

  // Stage 1: Input Processing
  onProgress({
    stage: 'input_processing',
    stageIndex: 1,
    message: 'Input Processing: Cleaning text, tokenizing & extracting entities/budget/restrictions...',
  });
  const inputStage = processInput({ description, alternatives, preferences: enrichedPreferences });

  if (inputStage.entities.alternatives.length < 2) {
    const err = new Error('Please provide at least two distinct alternatives or options to compare.');
    err.statusCode = 400;
    throw err;
  }

  const targetAlternatives = inputStage.entities.alternatives.slice(0, 5);

  // Stage 2 & 3: Intent Understanding + Domain & Sub-Domain Detection
  onProgress({
    stage: 'nlp_processing',
    stageIndex: 2,
    message: `Intent & Domain Analysis: Understanding objective for ${targetAlternatives.join(', ')}...`,
  });
  const nlpStage = processNLP(inputStage, customCriteria);
  const intentAnalysis = analyzeIntent({
    inputStage,
    nlpIntent: nlpStage.intent,
    clarificationAnswers,
  });
  onLog(
    `Intent: "${intentAnalysis.primaryObjective}" | Category: "${intentAnalysis.domainLabel}"`
  );

  // Stage 4 & 5: Query-Specific Criteria Generation + Relevance Filtering + Validation
  const generatedMeta = generateQuerySpecificCriteria({
    intentAnalysis,
    inputStage,
    customCriteria,
  });

  const relevanceResult =
    generatedMeta.mode === 'user_reviewed'
      ? {
          selectedCriteria: generatedMeta.candidateCriteria,
          conditionalCriteria: [],
          excludedCriteria: [],
        }
      : evaluateCriteriaRelevance({
          candidateCriteria: generatedMeta.candidateCriteria,
          intentAnalysis,
          inputStage,
          includeConditional: options.includeConditional !== false,
        });

  const initialValidation = validateCriteria({
    criteria: relevanceResult.selectedCriteria,
  });
  for (const logLine of initialValidation.validationLogs) onLog(logLine);

  // Merge user-requested/validated criteria with NLP weight inference reasons
  const nlpWeightMap = Object.fromEntries(nlpStage.criteria.map((c) => [c.key, c]));
  const baseCriteria = initialValidation.validCriteria.map((c) => {
    const nlpMatch = nlpWeightMap[c.key];
    const weight = nlpMatch && c.origin !== 'user_requested' ? Math.max(c.weight, nlpMatch.weight) : c.weight;
    return {
      ...c,
      weight,
      whyItMatters: c.whyItMatters || c.reasonForInclusion || c.description,
      weightReason:
        nlpMatch?.weightReason ||
        `Weighted ${weight}/10 (${c.relevanceLabel || 'Query-Relevant'} — ${c.reasonForInclusion || c.description})`,
    };
  });

  // Stage 6: Constraints Separation (Hard Constraints vs Soft Preferences vs Inferred Assumptions)
  const constraintProfile = buildConstraintProfile({
    intentAnalysis,
    criteria: baseCriteria,
    userHardConstraints,
    statedAssumptions: nlpStage.statedAssumptions || [],
  });

  // Stage 7: Query-Specific Personalization
  const profileText = buildUserProfileText({
    description: inputStage.cleanedDescription,
    preferences,
    clarificationAnswers,
  });

  const followUpMeta = generateClarifyingQuestions({
    alternatives: targetAlternatives,
    domain: nlpStage.intent.domain,
    subDomain: nlpStage.intent.subDomain,
    domainLabel: nlpStage.intent.domainLabel,
    description: inputStage.cleanedDescription,
    preferences: inputStage.cleanedPreferences,
    budget: inputStage.entities.budget,
    constraints: inputStage.entities.constraints,
    useCasePhrases: inputStage.entities.useCasePhrases,
    criteria: baseCriteria,
  });

  const personalizeAdjust =
    generatedMeta.mode === 'user_reviewed'
      ? { boostByKey: {}, boostReasons: {} }
      : computePersonalizeWeightAdjustments({
          questions: followUpMeta.questions,
          clarificationAnswers,
          criteria: baseCriteria,
          profileText,
        });

  const personalizedCriteria = baseCriteria.map((c) => {
    const boost = personalizeAdjust.boostByKey[c.key] || 0;
    if (!boost) return c;
    const nextWeight = Math.max(1, Math.min(10, Math.round((c.weight + boost) * 10) / 10));
    const reasons = personalizeAdjust.boostReasons[c.key] || [];
    return {
      ...c,
      weight: nextWeight,
      weightReason: reasons.length > 0 ? `${c.weightReason} + ${reasons.join('; ')}` : c.weightReason,
      source: 'personalized',
    };
  });

  // Apply bounded preference priors learned from user's past saved comparisons in this domain
  const learnedProfile = buildLearnedUserProfile(pastDecisions, nlpStage.intent.domain);
  const { criteria: effectiveCriteria, weightAdjustmentsApplied } = applyLearnedWeightPriors({
    criteria: personalizedCriteria,
    learnedProfile,
    explicitPreferences: inputStage.cleanedPreferences,
    hasUserReviewedCriteria: generatedMeta.mode === 'user_reviewed',
  });
  if (weightAdjustmentsApplied.length > 0) {
    onLog(
      `[Learning Engine] Learned from ${learnedProfile.domainCount} past ${nlpStage.intent.domainLabel} comparison(s): boosted ${weightAdjustmentsApplied
        .map((w) => w.label)
        .join(', ')}`
    );
  }
  const suitableSuggestions = suggestSuitableComparisons({
    pastDecisions,
    currentDomain: nlpStage.intent.domain,
    currentAlternatives: targetAlternatives,
    budget: inputStage.entities.budget,
  });

  // Stage 8a: Automated Research & Evidence Verification
  onProgress({
    stage: 'ai_research',
    stageIndex: 3,
    message: `AI Worker: Researching evidence across ${targetAlternatives.length} alternatives...`,
  });
  const researchStage = await researchAlternatives({
    alternatives: targetAlternatives,
    intentResult: nlpStage.intent,
    criteria: effectiveCriteria,
    description: inputStage.cleanedDescription,
    preferences: inputStage.cleanedPreferences,
    entities: inputStage.entities,
    options,
    onLog,
  });

  // Stage 8b: Applicability Matrix + Final Criteria Validation + Constraint Compliance
  const applicabilityMatrix = evaluateApplicabilityMatrix({
    alternatives: researchStage.alternatives,
    criteria: effectiveCriteria,
    intentAnalysis,
  });

  const postResearchValidation = validateCriteria({
    criteria: effectiveCriteria,
    applicabilityMatrix,
  });
  const approvedCriteria =
    postResearchValidation.validCriteria.length >= 2
      ? postResearchValidation.validCriteria
      : effectiveCriteria;

  const constraintResultsByAlt = {};
  for (const alt of researchStage.alternatives) {
    constraintResultsByAlt[alt.name] = evaluateAlternativeConstraints({
      alternative: alt,
      constraintProfile,
    });
    if (constraintResultsByAlt[alt.name].hasViolation) {
      onLog(
        `[Constraint Violation] ${alt.name}: ${constraintResultsByAlt[alt.name].violations.map((v) => v.label).join(', ')}`
      );
    }
  }

  // Stage 8c: Contextual Analysis Engine (Pros, Cons, Risks, Benefits, Real-World Guidance)
  onProgress({
    stage: 'ai_analysis',
    stageIndex: 4,
    message: 'AI Analysis Engine: Generating query-specific trade-offs, limitations & guidance...',
  });
  const analysisStage = analyzeAlternatives({
    researchedAlternatives: researchStage.alternatives,
    criteria: approvedCriteria,
    entities: inputStage.entities,
    intentResult: nlpStage.intent,
    intentAnalysis,
    constraintResultsByAlt,
    userProfileText: profileText,
  });

  // Stage 9: Deterministic Weighted Scoring + Profile Fit
  onProgress({
    stage: 'weighted_scoring',
    stageIndex: 5,
    message: 'Weighted Scoring: Normalizing applicable criteria, checking constraints & ranking...',
  });
  const scoringStage = computeWeightedScoring({
    analyzedAlternatives: analysisStage.alternatives,
    criteria: approvedCriteria,
    applicabilityMatrix,
    constraintResultsByAlt,
  });

  const profileFitMap = {};
  const anyCompliant = scoringStage.rankedAlternatives.some((a) => !a.hasHardConstraintViolation);

  const personalizedAlts = scoringStage.rankedAlternatives
    .map((alt) => {
      const fit = evaluateAlternativeProfileFit({
        alternative: alt,
        profileText,
        intentResult: nlpStage.intent,
        criteria: scoringStage.criteria,
      });
      profileFitMap[alt.name] = fit;
      const baseWeightedScore = alt.weightedScore;
      const adjustedScore = Math.max(
        0,
        Math.min(100, Math.round((baseWeightedScore + fit.fitScoreDelta) * 10) / 10)
      );
      if (fit.fitScoreDelta !== 0) {
        onLog(
          `[Profile Fit] ${alt.name}: base ${baseWeightedScore} ${fit.fitScoreDelta > 0 ? '+' : ''}${fit.fitScoreDelta} = ${adjustedScore}/100`
        );
      }
      return {
        ...alt,
        baseWeightedScore,
        weightedScore: adjustedScore,
        preferenceScore: adjustedScore,
        profileFitDelta: fit.fitScoreDelta,
        profileFitReasons: fit.fitReasons,
      };
    })
    .sort((a, b) => {
      if (anyCompliant && a.hasHardConstraintViolation !== b.hasHardConstraintViolation) {
        return a.hasHardConstraintViolation ? 1 : -1;
      }
      if (b.weightedScore !== a.weightedScore) return b.weightedScore - a.weightedScore;
      return (b.userRating || 0) - (a.userRating || 0);
    })
    .map((alt, idx) => ({ ...alt, rank: idx + 1 }));

  // Stage 10: Recommendation Engine
  onProgress({
    stage: 'recommendation',
    stageIndex: 6,
    message: 'Recommendation Engine: Synthesizing evidence-backed decision report...',
  });
  const recommendation = generateRecommendation({
    rankedAlternatives: personalizedAlts,
    criteria: scoringStage.criteria,
    intentResult: nlpStage.intent,
    intentAnalysis,
    entities: inputStage.entities,
    profileFitMap,
    clarificationAnswers,
    constraintProfile,
    statedAssumptions: nlpStage.statedAssumptions || [],
  });

  const computedTitle =
    title.trim() ||
    personalizedAlts.map((a) => a.inputName || a.name).join(' vs ');

  const durationMs = Date.now() - startedAt;

  // Stage 11: Complete Backward-Compatible Payload
  return {
    title: computedTitle,
    description: inputStage.cleanedDescription,
    preferences: preferences.trim(),
    clarificationAnswers,
    followUpQuestions: followUpMeta.questions,
    detectedContext: followUpMeta.detectedContext || [],
    domain: nlpStage.intent.domain,
    subDomain: nlpStage.intent.subDomain || null,
    domainLabel: nlpStage.intent.domainLabel,
    researchMode: researchStage.researchMode,
    statedAssumptions: nlpStage.statedAssumptions || [],
    intentAnalysis: {
      primaryObjective: intentAnalysis.primaryObjective,
      intendedUseCase: intentAnalysis.intendedUseCase,
      contextSufficiency: intentAnalysis.contextSufficiency,
      explicitInformation: intentAnalysis.explicitInformation,
      inferredInformation: intentAnalysis.inferredInformation,
      unknownInformation: intentAnalysis.unknownInformation,
    },
    criteriaAudit: {
      selected: scoringStage.criteria,
      conditional: relevanceResult.conditionalCriteria,
      excluded: [...relevanceResult.excludedCriteria, ...initialValidation.rejectedCriteria.map((r) => ({ ...r.criterion, relevanceDecisionReason: r.reason }))],
      validationLogs: [...initialValidation.validationLogs, ...postResearchValidation.validationLogs],
    },
    constraintSummary: {
      ...constraintProfile,
      resultsByAlternative: constraintResultsByAlt,
    },
    applicabilityMatrix,
    evidenceMetrics: {
      preferenceScore: personalizedAlts[0]?.preferenceScore ?? 0,
      evidenceCoveragePercent: Math.round(
        personalizedAlts.reduce((s, a) => s + (a.evidenceCoveragePercent ?? 0), 0) / (personalizedAlts.length || 1)
      ),
      evidenceConfidencePercent: recommendation.evidenceConfidencePercent,
      uncertaintyNotice: recommendation.uncertaintyNotice || null,
    },
    baseCriteria,
    criteria: scoringStage.criteria,
    alternatives: personalizedAlts,
    criterionWinners: analysisStage.criterionWinners,
    recommendation,
    learnedInsights: {
      historyCountInDomain: learnedProfile.domainCount,
      totalHistoryCount: learnedProfile.totalHistoryCount,
      topLearnedCriteria: learnedProfile.learnedCriteriaPriors.slice(0, 3),
      typicalBudget: learnedProfile.typicalBudget,
      weightAdjustmentsApplied,
      missingPeerAlternatives: suitableSuggestions.missingPeerAlternatives,
      suitableNextComparisons: suitableSuggestions.suitableComparisons,
    },
    pipelineTrace: {
      durationMs,
      inputProcessing: {
        cleanedDescription: inputStage.cleanedDescription,
        cleanedPreferences: inputStage.cleanedPreferences,
        totalTokens: inputStage.tokens.totalCount,
        meaningfulTokens: inputStage.tokens.sample,
        extractedBudget: inputStage.entities.budget,
        extractedConstraints: inputStage.entities.constraints,
        extractedUseCases: inputStage.entities.useCasePhrases || [],
        extractedAlternatives: targetAlternatives,
      },
      nlpProcessing: {
        intent: nlpStage.intent,
        criteriaMode: generatedMeta.mode,
        nlpAdjustments: nlpStage.nlpAdjustments,
      },
      aiAnalysis: {
        researchMode: researchStage.researchMode,
        sourcesUsed: personalizedAlts.map((a) => ({
          name: a.name,
          source: a.dataSource,
          confidence: a.confidence,
        })),
      },
      weightedScoring: scoringStage.scoringMeta,
    },
  };
}

/**
 * Re-computes Weighted Scoring & Recommendation instantaneously when user adjusts criterion weights
 * or updates Personalize profile answers without re-running external research.
 */
export function reweightAnalysis(existingAnalysis, updatedCriteriaWeights, nextClarificationAnswers = null) {
  const clarificationAnswers = nextClarificationAnswers || existingAnalysis.clarificationAnswers || {};
  const profileText = buildUserProfileText({
    description: existingAnalysis.description || '',
    preferences: existingAnalysis.preferences || '',
    clarificationAnswers,
  });

  const intentResult = existingAnalysis.pipelineTrace?.nlpProcessing?.intent || {
    domain: existingAnalysis.domain || 'general',
    subDomain: existingAnalysis.subDomain || null,
    domainLabel: existingAnalysis.domainLabel || 'General Decision',
    intentLabel: 'Custom Weighted Evaluation',
  };

  const hasExplicitSliders =
    updatedCriteriaWeights && Object.keys(updatedCriteriaWeights).length > 0;
  const sourceCriteria = hasExplicitSliders
    ? existingAnalysis.criteria
    : existingAnalysis.baseCriteria || existingAnalysis.criteria;

  const personalizeAdjust =
    !hasExplicitSliders && nextClarificationAnswers
      ? computePersonalizeWeightAdjustments({
          questions: existingAnalysis.followUpQuestions || [],
          clarificationAnswers,
          criteria: sourceCriteria,
          profileText,
        })
      : { boostByKey: {}, boostReasons: {} };

  const updatedCriteria = sourceCriteria.map((c) => {
    if (hasExplicitSliders) {
      const nextWeight = updatedCriteriaWeights?.[c.key];
      return {
        ...c,
        weight: nextWeight !== undefined ? Math.max(1, Math.min(10, Number(nextWeight) || 5)) : c.weight,
      };
    }
    const boost = personalizeAdjust.boostByKey[c.key] || 0;
    const nextWeight = Math.max(1, Math.min(10, Math.round((c.weight + boost) * 10) / 10));
    const reasons = personalizeAdjust.boostReasons[c.key] || [];
    return {
      ...c,
      weight: nextWeight,
      weightReason: reasons.length > 0 ? `${c.weightReason} + ${reasons.join('; ')}` : c.weightReason,
    };
  });

  const scoringStage = computeWeightedScoring({
    analyzedAlternatives: existingAnalysis.alternatives,
    criteria: updatedCriteria,
    applicabilityMatrix: existingAnalysis.applicabilityMatrix || null,
    constraintResultsByAlt: existingAnalysis.constraintSummary?.resultsByAlternative || {},
  });

  const profileFitMap = {};
  const anyCompliant = scoringStage.rankedAlternatives.some((a) => !a.hasHardConstraintViolation);

  const personalizedAlts = scoringStage.rankedAlternatives
    .map((alt) => {
      const fit = evaluateAlternativeProfileFit({
        alternative: alt,
        profileText,
        intentResult,
        criteria: scoringStage.criteria,
      });
      profileFitMap[alt.name] = fit;
      const baseWeightedScore = alt.weightedScore;
      const adjustedScore = Math.max(
        0,
        Math.min(100, Math.round((baseWeightedScore + fit.fitScoreDelta) * 10) / 10)
      );
      return {
        ...alt,
        baseWeightedScore,
        weightedScore: adjustedScore,
        preferenceScore: adjustedScore,
        profileFitDelta: fit.fitScoreDelta,
        profileFitReasons: fit.fitReasons,
      };
    })
    .sort((a, b) => {
      if (anyCompliant && a.hasHardConstraintViolation !== b.hasHardConstraintViolation) {
        return a.hasHardConstraintViolation ? 1 : -1;
      }
      if (b.weightedScore !== a.weightedScore) return b.weightedScore - a.weightedScore;
      return (b.userRating || 0) - (a.userRating || 0);
    })
    .map((alt, idx) => ({ ...alt, rank: idx + 1 }));

  const entities = {
    budget: existingAnalysis.pipelineTrace?.inputProcessing?.extractedBudget || null,
    constraints: existingAnalysis.pipelineTrace?.inputProcessing?.extractedConstraints || [],
    useCasePhrases: existingAnalysis.pipelineTrace?.inputProcessing?.extractedUseCases || [],
  };

  const recommendation = generateRecommendation({
    rankedAlternatives: personalizedAlts,
    criteria: scoringStage.criteria,
    intentResult,
    intentAnalysis: existingAnalysis.intentAnalysis || null,
    entities,
    profileFitMap,
    clarificationAnswers,
    constraintProfile: existingAnalysis.constraintSummary || null,
    statedAssumptions: existingAnalysis.statedAssumptions || [],
  });

  return {
    ...existingAnalysis,
    clarificationAnswers,
    criteria: scoringStage.criteria,
    alternatives: personalizedAlts,
    recommendation,
    evidenceMetrics: {
      preferenceScore: personalizedAlts[0]?.preferenceScore ?? 0,
      evidenceCoveragePercent: Math.round(
        personalizedAlts.reduce((s, a) => s + (a.evidenceCoveragePercent ?? 0), 0) / (personalizedAlts.length || 1)
      ),
      evidenceConfidencePercent: recommendation.evidenceConfidencePercent,
      uncertaintyNotice: recommendation.uncertaintyNotice || null,
    },
    pipelineTrace: {
      ...existingAnalysis.pipelineTrace,
      weightedScoring: scoringStage.scoringMeta,
    },
  };
}

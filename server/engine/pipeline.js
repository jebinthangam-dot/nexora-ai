/**
 * Nexora AI Master Decision Pipeline
 * Orchestrates all Block Diagram stages + Personalization / Profile Fit:
 * User Input (+ Clarification Answers) -> Input Processing -> NLP Processing -> AI Analysis Engine -> Weighted Scoring + Profile Fit -> Recommendation Engine
 */

import { processInput } from './inputProcessor.js';
import { processNLP } from './nlpProcessor.js';
import { researchAlternatives } from './researcher.js';
import { analyzeAlternatives } from './analysisEngine.js';
import { computeWeightedScoring } from './weightedScoring.js';
import { generateRecommendation } from './recommendationEngine.js';
import {
  buildUserProfileText,
  evaluateAlternativeProfileFit,
  generateClarifyingQuestions,
} from './clarificationEngine.js';

export async function runDecisionPipeline(payload) {
  const startedAt = Date.now();

  const {
    title = '',
    description = '',
    alternatives = [],
    preferences = '',
    clarificationAnswers = {},
    customCriteria = null,
    options = {},
    onProgress = () => {},
    onLog = () => {},
  } = payload || {};

  const answerValues = Object.values(clarificationAnswers || {}).filter(Boolean).join('; ');
  const enrichedPreferences = answerValues
    ? `${preferences ? `${preferences}. ` : ''}User profile: ${answerValues}`
    : preferences;

  // Stage 2: Input Processing
  onProgress({
    stage: 'input_processing',
    stageIndex: 1,
    message: 'Input Processing: Cleaning text, tokenizing & extracting entities/INR budget...',
  });
  const inputStage = processInput({ description, alternatives, preferences: enrichedPreferences });

  if (inputStage.entities.alternatives.length < 2) {
    const err = new Error('Please provide at least two distinct alternatives or options to compare.');
    err.statusCode = 400;
    throw err;
  }

  const targetAlternatives = inputStage.entities.alternatives.slice(0, 5);

  // Stage 3: NLP Processing
  onProgress({
    stage: 'nlp_processing',
    stageIndex: 2,
    message: `NLP Processing: Recognizing domain & extracting criteria for ${targetAlternatives.join(', ')}...`,
  });
  const nlpStage = processNLP(inputStage, customCriteria);
  onLog(`Detected domain "${nlpStage.intent.domainLabel}" and intent "${nlpStage.intent.intentLabel}"`);

  // Stage 4a: Automated Research & Data Gathering (Autonomous AI Worker)
  onProgress({
    stage: 'ai_research',
    stageIndex: 3,
    message: `AI Worker: Researching ${targetAlternatives.length} alternatives in parallel...`,
  });
  const researchStage = await researchAlternatives({
    alternatives: targetAlternatives,
    intentResult: nlpStage.intent,
    criteria: nlpStage.criteria,
    description: inputStage.cleanedDescription,
    preferences: inputStage.cleanedPreferences,
    entities: inputStage.entities,
    options,
    onLog,
  });

  // Stage 4b: AI Analysis Engine (Pros, Cons, Risks, Benefits)
  onProgress({
    stage: 'ai_analysis',
    stageIndex: 4,
    message: 'AI Analysis Engine: Synthesizing Pros, Cons, Risks & Benefits...',
  });
  const analysisStage = analyzeAlternatives({
    researchedAlternatives: researchStage.alternatives,
    criteria: nlpStage.criteria,
    entities: inputStage.entities,
  });

  // Stage 5: Weighted Scoring + Personal Profile Fit Adjustment
  onProgress({
    stage: 'weighted_scoring',
    stageIndex: 5,
    message: 'Weighted Scoring: Normalizing weights, applying profile fit & ranking...',
  });
  const scoringStage = computeWeightedScoring({
    analyzedAlternatives: analysisStage.alternatives,
    criteria: nlpStage.criteria,
  });

  const profileText = buildUserProfileText({
    description: inputStage.cleanedDescription,
    preferences,
    clarificationAnswers,
  });

  const profileFitMap = {};
  const personalizedAlts = scoringStage.rankedAlternatives
    .map((alt) => {
      const fit = evaluateAlternativeProfileFit({
        alternative: alt,
        profileText,
        intentResult: nlpStage.intent,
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
        profileFitDelta: fit.fitScoreDelta,
        profileFitReasons: fit.fitReasons,
      };
    })
    .sort((a, b) => {
      if (b.weightedScore !== a.weightedScore) return b.weightedScore - a.weightedScore;
      return (b.userRating || 0) - (a.userRating || 0);
    })
    .map((alt, idx) => ({ ...alt, rank: idx + 1 }));

  // Stage 6: Recommendation Engine
  onProgress({
    stage: 'recommendation',
    stageIndex: 6,
    message: 'Recommendation Engine: Generating personalized rationale & per-option explanations...',
  });
  const recommendation = generateRecommendation({
    rankedAlternatives: personalizedAlts,
    criteria: scoringStage.criteria,
    intentResult: nlpStage.intent,
    entities: inputStage.entities,
    profileFitMap,
    clarificationAnswers,
  });

  const followUpMeta = generateClarifyingQuestions({
    alternatives: targetAlternatives,
    domain: nlpStage.intent.domain,
  });

  const computedTitle =
    title.trim() ||
    personalizedAlts.map((a) => a.inputName || a.name).join(' vs ');

  const durationMs = Date.now() - startedAt;

  return {
    title: computedTitle,
    description: inputStage.cleanedDescription,
    preferences: preferences.trim(),
    clarificationAnswers,
    followUpQuestions: followUpMeta.questions,
    domain: nlpStage.intent.domain,
    domainLabel: nlpStage.intent.domainLabel,
    researchMode: researchStage.researchMode,
    criteria: scoringStage.criteria,
    alternatives: personalizedAlts,
    criterionWinners: analysisStage.criterionWinners,
    recommendation,
    pipelineTrace: {
      durationMs,
      inputProcessing: {
        cleanedDescription: inputStage.cleanedDescription,
        cleanedPreferences: inputStage.cleanedPreferences,
        totalTokens: inputStage.tokens.totalCount,
        meaningfulTokens: inputStage.tokens.sample,
        extractedBudget: inputStage.entities.budget,
        extractedConstraints: inputStage.entities.constraints,
        extractedAlternatives: targetAlternatives,
      },
      nlpProcessing: {
        intent: nlpStage.intent,
        criteriaMode: nlpStage.criteriaMode,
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
 * or updates clarificationAnswers in the interactive dashboard without re-running external research.
 */
export function reweightAnalysis(existingAnalysis, updatedCriteriaWeights, nextClarificationAnswers = null) {
  const updatedCriteria = existingAnalysis.criteria.map((c) => {
    const nextWeight = updatedCriteriaWeights?.[c.key];
    return {
      ...c,
      weight: nextWeight !== undefined ? Math.max(1, Math.min(10, Number(nextWeight) || 5)) : c.weight,
    };
  });

  const scoringStage = computeWeightedScoring({
    analyzedAlternatives: existingAnalysis.alternatives,
    criteria: updatedCriteria,
  });

  const intentResult = existingAnalysis.pipelineTrace?.nlpProcessing?.intent || {
    domain: existingAnalysis.domain || 'general',
    domainLabel: existingAnalysis.domainLabel || 'General Decision',
    intentLabel: 'Custom Weighted Evaluation',
  };

  const clarificationAnswers = nextClarificationAnswers || existingAnalysis.clarificationAnswers || {};
  const profileText = buildUserProfileText({
    description: existingAnalysis.description || '',
    preferences: existingAnalysis.preferences || '',
    clarificationAnswers,
  });

  const profileFitMap = {};
  const personalizedAlts = scoringStage.rankedAlternatives
    .map((alt) => {
      const fit = evaluateAlternativeProfileFit({
        alternative: alt,
        profileText,
        intentResult,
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
        profileFitDelta: fit.fitScoreDelta,
        profileFitReasons: fit.fitReasons,
      };
    })
    .sort((a, b) => {
      if (b.weightedScore !== a.weightedScore) return b.weightedScore - a.weightedScore;
      return (b.userRating || 0) - (a.userRating || 0);
    })
    .map((alt, idx) => ({ ...alt, rank: idx + 1 }));

  const entities = {
    budget: existingAnalysis.pipelineTrace?.inputProcessing?.extractedBudget || null,
    constraints: existingAnalysis.pipelineTrace?.inputProcessing?.extractedConstraints || [],
  };

  const recommendation = generateRecommendation({
    rankedAlternatives: personalizedAlts,
    criteria: scoringStage.criteria,
    intentResult,
    entities,
    profileFitMap,
    clarificationAnswers,
  });

  return {
    ...existingAnalysis,
    clarificationAnswers,
    criteria: scoringStage.criteria,
    alternatives: personalizedAlts,
    recommendation,
    pipelineTrace: {
      ...existingAnalysis.pipelineTrace,
      weightedScoring: scoringStage.scoringMeta,
    },
  };
}

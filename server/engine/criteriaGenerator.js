/**
 * Query-Adaptive Intelligence Engine — Module 2: Dynamic Criteria Generator
 * Generates focused, query-specific evaluation criteria with complete metadata:
 * id, name, description, relevanceHint, importanceLevel, reasonForInclusion,
 * measurementMethod, expectedEvidenceType, applicabilityHint, origin.
 * Never pads lists to fill a generic template quota.
 */

import { DOMAIN_PROFILES } from './nlpProcessor.js';

// In-memory LRU-bounded criteria cache for identical query + intent signatures
const CRITERIA_CACHE = new Map();
const MAX_CACHE_ENTRIES = 120;

export function clearCriteriaCache() {
  CRITERIA_CACHE.clear();
}

function makeCriterion({
  key,
  label,
  description,
  weight = 7.5,
  importanceLevel = 'high',
  reasonForInclusion,
  measurementMethod = 'Comparative evidence & spec synthesis (0–100)',
  expectedEvidenceType = 'Official documentation / verified benchmarks',
  origin = 'system_generated',
  higherIsBetter = true,
  whyItMatters,
  relevanceScoreHint = null,
  applicabilityScope = 'all',
  mandatory = false,
}) {
  return {
    id: key,
    key,
    name: label,
    label,
    description,
    weight,
    higherIsBetter,
    importanceLevel,
    reasonForInclusion: reasonForInclusion || description,
    whyItMatters: whyItMatters || reasonForInclusion || description,
    measurementMethod,
    expectedEvidenceType,
    origin,
    relevanceScoreHint,
    applicabilityScope,
    mandatory,
  };
}

/**
 * Generates deeply query-specific candidate criteria for focused scenarios
 * (e.g. high-write IoT databases, photography phones, MCA vs MBA after BSc CS)
 * plus domain/sub-domain/dynamic general fallback with candidate distractors so
 * Relevance Engine can cleanly filter & log inclusions/exclusions.
 */
export function generateQuerySpecificCriteria({
  intentAnalysis,
  inputStage,
  customCriteria = null,
}) {
  if (Array.isArray(customCriteria) && customCriteria.length >= 2) {
    const userBuilt = customCriteria
      .filter((c) => c && c.label && String(c.label).trim())
      .map((c, idx) => {
        const key = c.key || String(c.label).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || `custom_${idx + 1}`;
        const w = Math.max(1, Math.min(10, Number(c.weight) || 7));
        return makeCriterion({
          key,
          label: String(c.label).trim(),
          description: c.description || `User-specified evaluation metric: ${c.label}`,
          weight: w,
          importanceLevel: c.mandatory ? 'critical' : w >= 8 ? 'high' : 'medium',
          reasonForInclusion: c.reasonForInclusion || 'Explicitly configured or approved by the user.',
          measurementMethod: c.measurementMethod || 'Weighted user-priority rubric (0–100)',
          expectedEvidenceType: c.expectedEvidenceType || 'Specifications, verified research & comparison evidence',
          origin: 'user_requested',
          whyItMatters: c.whyItMatters || `Directly requested by you (priority ${w}/10).`,
          relevanceScoreHint: 95,
          mandatory: Boolean(c.mandatory),
        });
      });
    return {
      mode: 'user_reviewed',
      candidateCriteria: userBuilt,
      cacheHit: false,
    };
  }

  const text = `${inputStage?.cleanedDescription || ''} ${inputStage?.cleanedPreferences || ''} ${(intentAnalysis?.explicitInformation?.alternatives || []).join(' ')}`.toLowerCase();
  const alts = intentAnalysis?.explicitInformation?.alternatives || [];
  const altsBlob = alts.join(' ').toLowerCase();
  const cacheKey = `${intentAnalysis.domain}::${intentAnalysis.subDomain || ''}::${text}::${Boolean(intentAnalysis.budget)}`;

  if (CRITERIA_CACHE.has(cacheKey)) {
    return {
      mode: 'query_adaptive',
      candidateCriteria: CRITERIA_CACHE.get(cacheKey).map((c) => ({ ...c })),
      cacheHit: true,
    };
  }

  const candidates = [];

  // 1. Sub-case: Database for High-Write IoT / Time-Series / Telemetry
  if (
    intentAnalysis.subDomain === 'database' &&
    /\b(iot|telemetry|time[- ]series|high[- ]write|ingest|sensor|stream)\b/i.test(text)
  ) {
    candidates.push(
      makeCriterion({
        key: 'write_throughput',
        label: 'Write Throughput & Ingestion Speed',
        description: 'Sustained concurrent inserts/sec, WAL/append efficiency, and write-lock behavior under high load',
        weight: 9.5,
        importanceLevel: 'critical',
        reasonForInclusion: 'Your query explicitly targets high-write IoT telemetry where ingestion rate is the primary bottleneck.',
        measurementMethod: 'Write-concurrency architecture & benchmarked ingestion throughput',
        expectedEvidenceType: 'Engine storage benchmarks & official write-path docs',
        origin: 'user_requested',
        relevanceScoreHint: 96,
      }),
      makeCriterion({
        key: 'ingestion_architecture',
        label: 'Ingestion Architecture & Batching',
        description: 'Connection pooling, bulk/streaming ingest pipelines, and lock contention behavior',
        weight: 8.5,
        importanceLevel: 'high',
        reasonForInclusion: 'Telemetry pipelines spike concurrently and require predictable queuing/batching.',
        expectedEvidenceType: 'Official architecture & concurrency documentation',
        relevanceScoreHint: 90,
      }),
      makeCriterion({
        key: 'time_series_handling',
        label: 'Time-Series Handling & Retention',
        description: 'Partitioning, TTL auto-expiry, downsampling, and time-windowed aggregations (e.g., Timescale/Time-Series collections)',
        weight: 9,
        importanceLevel: 'critical',
        reasonForInclusion: 'IoT telemetry generates append-heavy timestamped records requiring partitioning and retention.',
        expectedEvidenceType: 'Time-series extension/collection documentation',
        relevanceScoreHint: 94,
      }),
      makeCriterion({
        key: 'query_patterns',
        label: 'Telemetry Query & Aggregation Patterns',
        description: 'Range scans, rollups, secondary indexes, and join support across device metadata',
        weight: 8,
        importanceLevel: 'high',
        reasonForInclusion: 'Telemetry must remain queryable for alerts, dashboards, and anomaly detection.',
        expectedEvidenceType: 'Query planner & indexing documentation',
        relevanceScoreHint: 86,
      }),
      makeCriterion({
        key: 'storage_efficiency',
        label: 'Storage Efficiency & Compression',
        description: 'Disk footprint per telemetry event, columnar/BSON compression, and index overhead',
        weight: 8,
        importanceLevel: 'high',
        reasonForInclusion: 'High-volume IoT data multiplies cloud storage costs rapidly without compression.',
        expectedEvidenceType: 'Storage engine compression benchmarks',
        relevanceScoreHint: 84,
      }),
      makeCriterion({
        key: 'replication',
        label: 'Replication, Sharding & High Availability',
        description: 'Multi-node horizontal write scaling, replica lag, and automated failover safety',
        weight: 7.5,
        importanceLevel: 'high',
        reasonForInclusion: 'Production IoT pipelines require continuous uptime across shards/replicas.',
        expectedEvidenceType: 'Distributed consensus & clustering docs',
        relevanceScoreHint: 78,
      }),
      makeCriterion({
        key: 'cost',
        label: 'Operational Complexity & Ops Cost',
        description: 'Cluster tuning effort, memory/CPU overhead, and managed cloud pricing',
        weight: 7.5,
        importanceLevel: 'medium',
        reasonForInclusion: 'Balances performance gains against DevOps staffing and hosting bills.',
        expectedEvidenceType: 'Managed service pricing & ops complexity reports',
        relevanceScoreHint: 74,
      }),
      // Borderline/low-relevance candidates intentionally supplied so Relevance Engine filters out noise cleanly
      makeCriterion({
        key: 'ui_appearance',
        label: 'Admin GUI Appearance',
        description: 'Visual styling of bundled GUI tools',
        weight: 3,
        importanceLevel: 'conditional',
        reasonForInclusion: 'Evaluated as background convenience check.',
        relevanceScoreHint: 24,
      }),
      makeCriterion({
        key: 'general_popularity',
        label: 'General Social Popularity',
        description: 'Broad consumer brand familiarity unrelated to write throughput',
        weight: 3,
        importanceLevel: 'conditional',
        reasonForInclusion: 'General community awareness signal.',
        relevanceScoreHint: 30,
      })
    );
  }
  // 2. Sub-case: Smartphone specifically focused on Photography / Camera / Video
  else if (
    intentAnalysis.domain === 'smartphone' &&
    /\b(photography|photo|photos|camera|portrait|low[- ]light|camera phone|vlog|selfie)\b/i.test(text) &&
    !/\b(gaming|bgmi|codm|fps|budget|cheap)\b/i.test(text)
  ) {
    candidates.push(
      makeCriterion({
        key: 'camera',
        label: 'Main Camera Image Quality',
        description: 'Sensor size, dynamic range, color science, shutter lag, and detail retention in daylight',
        weight: 9.5,
        importanceLevel: 'critical',
        reasonForInclusion: 'Primary objective of a photography-focused smartphone comparison.',
        measurementMethod: 'Sensor specs, DXOMARK/independent camera tests & computational pipeline analysis',
        expectedEvidenceType: 'Camera sensor specs & photographic lab tests',
        origin: 'user_requested',
        relevanceScoreHint: 98,
      }),
      makeCriterion({
        key: 'low_light',
        label: 'Low-Light & Night Performance',
        description: 'Noise suppression, night-mode exposure accuracy, and shadow detail without blur',
        weight: 9,
        importanceLevel: 'critical',
        reasonForInclusion: 'Separates true camera flagships from average sensors indoors and at night.',
        expectedEvidenceType: 'Low-light sample evaluations & aperture/sensor specs',
        relevanceScoreHint: 92,
      }),
      makeCriterion({
        key: 'stabilization',
        label: 'Optical Image Stabilization (OIS / EIS)',
        description: 'Hand-shake compensation in handheld photos and walking 4K video',
        weight: 8.5,
        importanceLevel: 'high',
        reasonForInclusion: 'Prevents motion blur in night shots and shaky video clips.',
        expectedEvidenceType: 'OIS hardware specs & video stabilization reviews',
        relevanceScoreHint: 88,
      }),
      makeCriterion({
        key: 'portrait_zoom',
        label: 'Portrait Photography & Telephoto Optical Zoom',
        description: 'Edge detection, skin-tone rendering, natural bokeh, and 2x–5x optical telephoto clarity',
        weight: 8.5,
        importanceLevel: 'high',
        reasonForInclusion: 'Critical for portraits, events, and subject isolation.',
        expectedEvidenceType: 'Telephoto focal length specs & portrait evaluations',
        relevanceScoreHint: 87,
      }),
      makeCriterion({
        key: 'video_recording',
        label: '4K / Log Video Recording Quality',
        description: '4K60 HDR consistency, lens-switching smoothness, autofocus tracking, and mic clarity',
        weight: 8,
        importanceLevel: 'high',
        reasonForInclusion: 'Measures creator and family video dependability.',
        expectedEvidenceType: 'Video codec/HDR specs & creator tests',
        relevanceScoreHint: 83,
      }),
      makeCriterion({
        key: 'front_camera',
        label: 'Front / Selfie Camera Quality',
        description: 'Autofocus sharpness, dynamic range, and skin-tone naturalness on front sensor',
        weight: 7,
        importanceLevel: 'medium',
        reasonForInclusion: 'Important for selfies, video calls, and vlogging.',
        expectedEvidenceType: 'Front sensor specs & selfie tests',
        relevanceScoreHint: 72,
      }),
      makeCriterion({
        key: 'battery',
        label: 'Camera Session Battery Endurance',
        description: 'Power draw during extended photo walks & 4K shooting',
        weight: 6,
        importanceLevel: 'conditional',
        reasonForInclusion: 'Conditional practical check so long photo outings do not drain battery prematurely.',
        expectedEvidenceType: 'Battery capacity & camera drain reviews',
        relevanceScoreHint: 56,
      }),
      makeCriterion({
        key: 'gaming_fps',
        label: 'Heavy 3D Gaming FPS',
        description: 'Sustained BGMI/Genshin GPU frame rates',
        weight: 3,
        importanceLevel: 'conditional',
        reasonForInclusion: 'Unrequested GPU gaming metric for a pure photography query.',
        relevanceScoreHint: 28,
      })
    );
  }
  // 3. Sub-case: Postgraduate Degree Comparison (e.g., MCA vs MBA after BSc Computer Science)
  else if (
    (intentAnalysis.domain === 'education' || intentAnalysis.domain === 'career') &&
    (/\b(mca|mba|m\.tech|pgdm|after\s+bsc|degree|postgraduate|msc)\b/i.test(`${text} ${altsBlob}`) ||
      (/\bmca\b/i.test(altsBlob) && /\bmba\b/i.test(altsBlob)))
  ) {
    const hasBscCs = /\b(bsc|b\.sc|bca|computer science|cs|it)\b/i.test(text);
    candidates.push(
      makeCriterion({
        key: 'eligibility',
        label: hasBscCs ? 'Eligibility Fit (After BSc CS)' : 'Academic Eligibility & Prerequisites',
        description: 'Direct qualification alignment, mathematics/CS prerequisites, and admission criteria',
        weight: 8.5,
        importanceLevel: 'critical',
        reasonForInclusion: hasBscCs
          ? 'Checks direct eligibility and bridge advantages specifically for a BSc Computer Science graduate.'
          : 'Verifies whether your current degree meets admission requirements cleanly.',
        expectedEvidenceType: 'Official university/AICTE/UGC admission eligibility rules',
        origin: hasBscCs ? 'user_requested' : 'system_generated',
        relevanceScoreHint: 92,
      }),
      makeCriterion({
        key: 'curriculum',
        label: 'Curriculum & Skill Depth',
        description: 'Core coursework alignment (systems/AI/software engineering vs management/strategy/finance)',
        weight: 8.5,
        importanceLevel: 'high',
        reasonForInclusion: 'Shows how closely daily coursework builds on existing skills vs pivoting.',
        expectedEvidenceType: 'Official syllabus & semester credit structure',
        relevanceScoreHint: 89,
      }),
      makeCriterion({
        key: 'growth',
        label: 'Career Pathways & Role Eligibility',
        description: 'Target roles unlocked (SDE/Cloud/AI Engineer vs Product Manager/Consultant/Analyst)',
        weight: 9,
        importanceLevel: 'critical',
        reasonForInclusion: 'Defines day-to-day work trajectory immediately after graduation.',
        expectedEvidenceType: 'Alumni role outcomes & campus recruiter job descriptions',
        relevanceScoreHint: 94,
      }),
      makeCriterion({
        key: 'placements',
        label: 'Placement Outcomes & Median Packages',
        description: 'Verified placement rates, median starting CTC, and recruiting company tiers',
        weight: 9,
        importanceLevel: 'critical',
        reasonForInclusion: 'Directly drives initial financial payback and first-job security.',
        expectedEvidenceType: 'NIRF / institute placement reports',
        relevanceScoreHint: 93,
      }),
      makeCriterion({
        key: 'financial',
        label: 'Course Fees & 5-Year ROI',
        description: 'Total tuition + living expenses compared against realistic starting salary',
        weight: 8,
        importanceLevel: 'high',
        reasonForInclusion: 'Program costs vary dramatically (e.g., ₹1–5L vs ₹6–25L).',
        expectedEvidenceType: 'Official institute fee schedules & ROI data',
        relevanceScoreHint: 85,
      }),
      makeCriterion({
        key: 'entrance_exams',
        label: 'Entrance Exam Requirements & Prep Effort',
        description: 'Applicable admission tests (NIMCET / CUET-PG / TANCET vs CAT / XAT / CMAT) and cutoff competition',
        weight: 7.5,
        importanceLevel: 'high',
        reasonForInclusion: 'Admission path and prep syllabus differ sharply across technical vs management tracks.',
        expectedEvidenceType: 'Official exam bulletins (NIMCET, CAT, CUET-PG)',
        applicabilityScope: 'option_specific',
        relevanceScoreHint: 82,
      }),
      makeCriterion({
        key: 'alignment',
        label: 'Long-Term Career Opportunities (5–10 Yrs)',
        description: 'Senior engineering ceiling vs leadership, startup, and global mobility',
        weight: 8,
        importanceLevel: 'high',
        reasonForInclusion: 'Captures career ceiling beyond first placement.',
        expectedEvidenceType: 'Industry career progression & compensation studies',
        relevanceScoreHint: 84,
      })
    );
  }
  // 4. General Query-Adaptive Extraction from NLP intent + domain/sub-domain/dynamic criteria
  else {
    const baseList =
      Array.isArray(intentAnalysis.intent?.subDomainCriteria) && intentAnalysis.intent.subDomainCriteria.length > 0
        ? intentAnalysis.intent.subDomainCriteria
        : DOMAIN_PROFILES[intentAnalysis.domain] && intentAnalysis.domain !== 'general'
        ? DOMAIN_PROFILES[intentAnalysis.domain].defaultCriteria
        : null;

    if (baseList) {
      for (const b of baseList) {
        candidates.push(
          makeCriterion({
            key: b.key,
            label: b.label,
            description: b.description,
            weight: b.weight,
            importanceLevel: b.weight >= 8.5 ? 'critical' : b.weight >= 7.5 ? 'high' : 'medium',
            reasonForInclusion: b.whyItMatters || b.description,
            whyItMatters: b.whyItMatters || b.description,
            origin: intentAnalysis.intent?.matchedIntentSignals?.some((s) => b.label.toLowerCase().includes(s))
              ? 'user_requested'
              : 'system_generated',
          })
        );
      }
    } else {
      // Unlisted / custom comparison: synthesize purely from user objective, constraints, budget & alternatives
      const useCase = intentAnalysis.intendedUseCase || 'your primary goal';
      candidates.push(
        makeCriterion({
          key: 'fit_use_case',
          label: `Suitability for ${useCase.slice(0, 36)}`,
          description: `Real effectiveness for "${useCase}" across ${alts.join(' vs ') || 'the compared options'}`,
          weight: 9,
          importanceLevel: 'critical',
          reasonForInclusion: 'Directly aligned with the objective expressed in your query.',
          origin: 'user_requested',
          relevanceScoreHint: 93,
        }),
        makeCriterion({
          key: 'performance',
          label: 'Real-World Execution & Consistency',
          description: 'Dependable day-to-day performance without bottlenecks or fragility',
          weight: 8,
          importanceLevel: 'high',
          reasonForInclusion: 'Evaluates practical reliability in everyday use.',
          relevanceScoreHint: 82,
        }),
        makeCriterion({
          key: 'usability',
          label: 'Daily Convenience & Practical Fit',
          description: 'Everyday ease of adoption, time demand, and ongoing effort',
          weight: 7.5,
          importanceLevel: 'high',
          reasonForInclusion: 'Measures day-to-day friction and how smoothly each option fits your routine.',
          relevanceScoreHint: 76,
        }),
        makeCriterion({
          key: 'value',
          label: intentAnalysis.budget ? `Cost Fit vs ${intentAnalysis.budget.raw}` : 'Total Cost & Long-Term Value',
          description: 'Upfront price or effort plus recurring expenses relative to real benefit',
          weight: intentAnalysis.budget ? 9 : 8,
          importanceLevel: intentAnalysis.budget ? 'critical' : 'high',
          reasonForInclusion: intentAnalysis.budget
            ? `Explicitly reflects your ${intentAnalysis.budget.raw} budget target.`
            : 'Protects financial efficiency over the expected horizon.',
          origin: intentAnalysis.budget ? 'user_requested' : 'system_generated',
          relevanceScoreHint: intentAnalysis.budget ? 92 : 78,
        }),
        makeCriterion({
          key: 'risk',
          label:
            intentAnalysis.explicitRestrictions.length > 0
              ? `Downside Risk & Avoidance Fit`
              : 'Downside Risk & Long-Term Trade-Offs',
          description:
            intentAnalysis.explicitRestrictions.length > 0
              ? `Safety against stated restrictions (${intentAnalysis.explicitRestrictions.map((r) => r.target).join(', ')})`
              : 'Hidden drawbacks, flexibility to switch, and long-term sustainability',
          weight: intentAnalysis.explicitRestrictions.length > 0 ? 8.5 : 7,
          importanceLevel: intentAnalysis.explicitRestrictions.length > 0 ? 'high' : 'medium',
          reasonForInclusion:
            intentAnalysis.explicitRestrictions.length > 0
              ? 'Verifies compliance with explicit user restrictions.'
              : 'Highlights potential downsides and commitment risk before deciding.',
          relevanceScoreHint: intentAnalysis.explicitRestrictions.length > 0 ? 86 : 68,
        })
      );
    }
  }

  // LRU cache insert
  if (CRITERIA_CACHE.size >= MAX_CACHE_ENTRIES) {
    const oldest = CRITERIA_CACHE.keys().next().value;
    if (oldest) CRITERIA_CACHE.delete(oldest);
  }
  CRITERIA_CACHE.set(cacheKey, candidates.map((c) => ({ ...c })));

  return {
    mode: 'query_adaptive',
    candidateCriteria: candidates,
    cacheHit: false,
  };
}

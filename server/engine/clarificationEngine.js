/**
 * Clarification & Personalization Engine
 * Generates context-aware follow-up questions before/during analysis and evaluates
 * how well each alternative matches the user's specific background, skills, and goals.
 */

const PAIR_SPECIFIC_RULES = [
  {
    match: (alts) => {
      const joined = alts.join(' ').toLowerCase();
      return joined.includes('mca') && joined.includes('mba');
    },
    questions: [
      {
        id: 'background',
        question: 'What is your current educational background / graduation stream?',
        options: [
          'Computer Science / BCA / B.Sc CS / IT',
          'Commerce / BBA / Arts / Non-CS',
          'Engineering (Non-CS) or Working Professional',
        ],
        allowCustom: true,
      },
      {
        id: 'career_goal',
        question: 'What role or career path do you see yourself in after graduation?',
        options: [
          'Software Developer / AI-ML / Cloud Architect',
          'Product Manager / Business Analyst / Consulting / Finance',
          'Tech Startup Founder or Techno-Managerial Lead',
        ],
        allowCustom: true,
      },
      {
        id: 'coding_interest',
        question: 'How do you feel about daily programming & technical problem-solving?',
        options: [
          'I enjoy coding and want deep technical mastery',
          'Okay with basic tech, prefer strategy & people management',
          'No interest in coding — prefer business, marketing, or finance',
        ],
        allowCustom: true,
      },
      {
        id: 'exam_budget',
        question: 'Which entrance exam & fee range fits you better?',
        options: [
          'NIMCET / CUET-PG / TANCET (MCA: ₹1L–₹5L affordable)',
          'CAT / XAT / CMAT (MBA: ₹6L–₹25L top B-schools)',
          'Flexible — looking for highest long-term ROI',
        ],
        allowCustom: true,
      },
    ],
  },
];

const DOMAIN_QUESTIONS = {
  career: [
    {
      id: 'background',
      question: 'What is your current academic or professional background?',
      options: [
        'Computer Science / IT / Technical background',
        'Business / Management / Commerce / Non-Tech',
        'Experienced working professional (2+ years)',
      ],
      allowCustom: true,
    },
    {
      id: 'career_goal',
      question: 'What is your top 3–5 year priority?',
      options: [
        'Deep technical expertise & high-paying tech roles',
        'Leadership, management & rapid compensation growth',
        'Stability, work-life balance & low financial risk',
      ],
      allowCustom: true,
    },
    {
      id: 'risk_appetite',
      question: 'What is your risk & financial comfort level?',
      options: [
        'Low risk — prefer predictable ROI & lower fees',
        'Moderate — willing to invest for top brand/network',
        'High upside — comfortable with startup/pivot risk',
      ],
      allowCustom: true,
    },
  ],
  smartphone: [
    {
      id: 'primary_use',
      question: 'What will you use the phone for most every day?',
      options: [
        'Photography, reels & 4K video creation',
        'Heavy gaming (BGMI/CODM) & fast charging',
        'Balanced daily work, UPI, calls & long battery',
      ],
      allowCustom: true,
    },
    {
      id: 'ecosystem_pref',
      question: 'Which ecosystem & upgrade horizon do you prefer?',
      options: [
        'Android (customization, fast charging, value)',
        'Apple iOS (Mac/iPad sync, resale value)',
        'Open to either — whichever gives best value for 4+ years',
      ],
      allowCustom: true,
    },
  ],
  laptop: [
    {
      id: 'workload',
      question: 'What is your primary workload on this laptop?',
      options: [
        'Software coding, Docker, web/AI development',
        'Video editing, 3D/CAD or heavy GPU rendering',
        'Office productivity, college, browsing & travel',
      ],
      allowCustom: true,
    },
    {
      id: 'os_pref',
      question: 'Do you have a strong OS or port preference?',
      options: [
        'macOS (battery & silent speed)',
        'Windows / Linux (ports, gaming, corporate apps)',
        'No preference — best overall engineering fit',
      ],
      allowCustom: true,
    },
  ],
  vehicle: [
    {
      id: 'daily_usage',
      question: 'What does your weekly driving in India look like?',
      options: [
        'Mostly city office commute (30–60 km/day) with home parking',
        'Frequent 300+ km highway road trips across states',
        'Mixed city + weekend family trips (charging access uncertain)',
      ],
      allowCustom: true,
    },
    {
      id: 'priority',
      question: 'What matters most to your family?',
      options: [
        'Lowest running cost (₹1/km) & 5-star safety',
        'Zero range anxiety & high 5-year resale value',
        'Rear seat comfort & maximum cabin/boot space',
      ],
      allowCustom: true,
    },
  ],
  cloud: [
    {
      id: 'team_profile',
      question: 'What best describes your engineering team & stack?',
      options: [
        'Startup / Kubernetes / AI-ML & fast shipping',
        'Enterprise / BFSI / Microsoft .NET & compliance',
        'Multi-purpose SaaS scaling across Indian regions',
      ],
      allowCustom: true,
    },
  ],
  audio: [
    {
      id: 'usage_env',
      question: 'Where will you use these headphones most?',
      options: [
        'Flights, metro commutes & noisy offices (max ANC)',
        'All-day WFH calls & long comfort sessions',
        'Apple ecosystem Spatial Audio & luxury build',
      ],
      allowCustom: true,
    },
  ],
  finance: [
    {
      id: 'investor_profile',
      question: 'What best describes your investing / finance style in India?',
      options: [
        'Beginner — monthly Mutual Fund SIPs & simple UI',
        'Active equity / F&O trader needing pro charts & tax reports',
        'Long-term low-risk wealth building & ₹0 hidden fees',
      ],
      allowCustom: true,
    },
  ],
  productivity: [
    {
      id: 'workflow',
      question: 'How do you primarily manage notes & projects?',
      options: [
        'Team collaboration, shared wikis & cloud databases',
        'Solo speed, offline privacy & local Markdown ownership',
        'Balanced personal + AI-assisted daily productivity',
      ],
      allowCustom: true,
    },
  ],
  general: [
    {
      id: 'background',
      question: 'What is your current background or starting point for this decision?',
      options: [
        'Technical / Analytical background',
        'Business / Creative / Management background',
        'Beginner / First-time buyer exploring options',
      ],
      allowCustom: true,
    },
    {
      id: 'main_priority',
      question: 'If you had to pick one deciding factor, what matters most?',
      options: [
        'Best long-term quality & performance',
        'Maximum value for money & lower cost',
        'Lowest risk & easiest adoption',
      ],
      allowCustom: true,
    },
  ],
};

/**
 * Generates 2-4 targeted follow-up questions for the given alternatives & detected domain.
 */
export function generateClarifyingQuestions({ alternatives = [], domain = 'general' }) {
  for (const rule of PAIR_SPECIFIC_RULES) {
    if (rule.match(alternatives)) {
      return {
        isPairSpecific: true,
        questions: rule.questions,
      };
    }
  }

  return {
    isPairSpecific: false,
    questions: DOMAIN_QUESTIONS[domain] || DOMAIN_QUESTIONS.general,
  };
}

/**
 * Normalizes clarification answers + free-text description/preferences into a unified user profile signal.
 */
export function buildUserProfileText({ description = '', preferences = '', clarificationAnswers = {} }) {
  const answerText = Object.values(clarificationAnswers || {})
    .filter(Boolean)
    .join(' ');
  return `${description} ${preferences} ${answerText}`.toLowerCase().trim();
}

/**
 * Evaluates personalized profile fit for an alternative given user's background & clarification answers.
 * Returns a fit score adjustment (-14 to +16) and clear fit explanations.
 */
export function evaluateAlternativeProfileFit({ alternative, profileText, intentResult }) {
  if (!profileText) {
    return {
      fitScoreDelta: 0,
      fitPercent: Math.min(95, Math.round(alternative.weightedScore || 75)),
      fitReasons: [],
    };
  }

  const nameLower = `${alternative.name || ''} ${alternative.category || ''} ${alternative.bestFor || ''}`.toLowerCase();
  const fullAltBlob = `${nameLower} ${alternative.summary || ''} ${(alternative.pros || []).join(' ')}`.toLowerCase();

  let delta = 0;
  const fitReasons = [];

  const sanitizedProfile = profileText.replace(/\bnon-cs\b/gi, 'non_cs').replace(/no interest in coding/gi, 'avoids_coding');

  const isTechUser =
    /\b(cs|computer science|bca|b\.sc cs|it|software|coding|programming|developer|engineer|ai|ml|cloud|nimcet|tech)\b/i.test(
      sanitizedProfile
    );
  const isMgmtUser =
    /\b(management|consulting|finance|marketing|bba|commerce|business|product manager|strategy|cat|xat|avoids_coding|non_cs|people management|leadership|non-coding)\b/i.test(
      sanitizedProfile
    );
  const wantsCoding = /\b(enjoy coding|love coding|technical mastery|software developer|ai-ml|architect|coding)\b/i.test(
    sanitizedProfile
  );
  const avoidsCoding = /\b(avoids_coding|away from coding|prefer strategy|prefer business)\b/i.test(sanitizedProfile);

  const isTechnicalOption =
    intentResult?.domain === 'career' &&
    (/\b(mca|master of computer|m\.tech|software|sde|developer|technical|engineering)\b/i.test(nameLower) ||
      (alternative.profileTags || []).includes('technical_cs'));
  const isManagementOption =
    intentResult?.domain === 'career' &&
    (/\b(mba|master of business|management|consulting|finance|product)\b/i.test(nameLower) ||
      (alternative.profileTags || []).includes('management_business'));

  // CS / Technical background vs Management background personalization (e.g., MCA vs MBA)
  if (isTechnicalOption) {
    if (isTechUser) {
      delta += 9;
      fitReasons.push('Directly builds on your CS/IT background instead of starting from scratch');
    }
    if (wantsCoding) {
      delta += 7;
      fitReasons.push('Aligns with your preference for coding & deep technical problem-solving');
    }
    if (avoidsCoding && !isTechUser) {
      delta -= 10;
      fitReasons.push('Heavy programming curriculum conflicts with your non-coding preference');
    }
  }

  if (isManagementOption) {
    if (isMgmtUser && !wantsCoding) {
      delta += 10;
      fitReasons.push('Matches your career interest in management, strategy, product, or finance');
    }
    if (isTechUser && wantsCoding && !isMgmtUser) {
      delta -= 6;
      fitReasons.push('Shifts focus away from hands-on coding where your CS background already shines');
    }
    if (isTechUser && /\b(product manager|techno-managerial|startup founder|leadership)\b/i.test(profileText)) {
      delta += 6;
      fitReasons.push('Combines your technical background with business & leadership leverage');
    }
  }

  // Vehicle / EV vs ICE personalization
  if (intentResult?.domain === 'vehicle') {
    const cityHomeCharge = /\b(city|home parking|running cost|₹1\/km)\b/i.test(profileText);
    const highwayNoCharge = /\b(highway|no home|range anxiety|multi-state|charging access uncertain)\b/i.test(profileText);
    const isEV = /\b(ev|electric|nexon\.ev|windsor)\b/i.test(nameLower);
    if (isEV && cityHomeCharge) {
      delta += 7;
      fitReasons.push('Ideal for daily city commute with ~₹1/km EV running cost savings');
    } else if (isEV && highwayNoCharge) {
      delta -= 6;
      fitReasons.push('Charging stops/home charger dependency requires extra planning for frequent highways');
    } else if (!isEV && highwayNoCharge) {
      delta += 8;
      fitReasons.push('Eliminates range anxiety for frequent intercity highway travel');
    }
  }

  // Ecosystem & generic keyword alignment
  if (/\b(apple|iphone|mac|ios)\b/i.test(profileText) && /\b(apple|iphone|macbook|airpods)\b/i.test(fullAltBlob)) {
    delta += 5;
    fitReasons.push('Matches your Apple ecosystem preference');
  }
  if (/\b(android|fast charging|value|affordable|budget|low fee|low cost)\b/i.test(profileText) && (alternative.scores?.value >= 85 || alternative.scores?.cost >= 85 || alternative.scores?.financial >= 85)) {
    delta += 4;
    fitReasons.push('Strong alignment with your budget & value priority');
  }
  if (/\b(gaming|bgmi|fps)\b/i.test(profileText) && /\b(gaming|144hz|snapdragon 8|bgmi|rtx)\b/i.test(fullAltBlob)) {
    delta += 5;
    fitReasons.push('Tailored for high-FPS gaming performance');
  }

  const clampedDelta = Math.max(-12, Math.min(16, delta));
  return {
    fitScoreDelta: clampedDelta,
    fitReasons,
  };
}

/**
 * Generates clear, honest "Why [Option] is Best" + "When to Choose Another" explanation for EVERY alternative.
 */
export function buildPerOptionExplanation({ alternative, allAlternatives, criteria, intentResult, fitInfo }) {
  const sortedCriteria = [...criteria].sort(
    (a, b) => (alternative.breakdown?.[b.key]?.rawScore ?? 0) - (alternative.breakdown?.[a.key]?.rawScore ?? 0)
  );
  const top1 = sortedCriteria[0];
  const top2 = sortedCriteria[1] || top1;
  const s1 = alternative.breakdown?.[top1?.key]?.rawScore ?? 80;
  const s2 = alternative.breakdown?.[top2?.key]?.rawScore ?? 75;

  const isWinner = alternative.rank === 1;
  const prosSnippet = (alternative.analysis?.pros || alternative.pros || []).slice(0, 2).join('; ');
  const consSnippet = (alternative.analysis?.cons || alternative.cons || [])[0] || '';

  const whyBest =
    alternative.whyBestTemplate ||
    `${alternative.name} stands out for ${alternative.bestFor || intentResult.domainLabel}. Its biggest strengths are ${top1?.label} (${s1}/100) and ${top2?.label} (${s2}/100)${prosSnippet ? ` — specifically: ${prosSnippet}` : ''}.`;

  const whyChooseOverOthers = isWinner
    ? fitInfo.fitReasons.length > 0
      ? `Best overall match for your profile because: ${fitInfo.fitReasons.join('; ')}.`
      : `Leads all compared options with a ${alternative.weightedScore}/100 personalized weighted score.`
    : consSnippet
    ? `Choose ${alternative.name} if ${top1?.label} is your top priority over overall balance (watch out: ${consSnippet}).`
    : `Strong alternative if ${alternative.bestFor} matches your personal goals.`;

  return {
    name: alternative.name,
    rank: alternative.rank,
    weightedScore: alternative.weightedScore,
    profileFitDelta: fitInfo.fitScoreDelta,
    profileFitPercent: Math.max(
      45,
      Math.min(99, Math.round(alternative.weightedScore + (fitInfo.fitScoreDelta > 0 ? 3 : 0)))
    ),
    isRecommended: isWinner,
    bestFor: alternative.bestFor,
    whyBest,
    whyChooseOverOthers,
    fitReasons: fitInfo.fitReasons,
    keyStrengths: [
      top1 ? `${top1.label}: ${s1}/100` : null,
      top2 ? `${top2.label}: ${s2}/100` : null,
    ].filter(Boolean),
    mainCaveat: consSnippet,
  };
}

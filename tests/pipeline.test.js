import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import http from 'node:http';
import { Duplex } from 'node:stream';

import { processInput } from '../server/engine/inputProcessor.js';
import { processNLP } from '../server/engine/nlpProcessor.js';
import { computeWeightedScoring } from '../server/engine/weightedScoring.js';
import { runDecisionPipeline, reweightAnalysis } from '../server/engine/pipeline.js';
import { extractStructuredFactsFromText, runAutonomousOptionWorker } from '../server/engine/aiWorker.js';
import { findCuratedMatch } from '../server/engine/knowledgeBase.js';
import { cleanSearchQuery, fetchWikipediaDetailed, parseQuestionIntent, extractFactFromInfobox } from '../server/engine/webSearch.js';
import { buildGeminiRequest } from '../server/engine/geminiClient.js';
import { createServer } from '../server/index.js';

/**
 * Invokes an Express app in-process using real Node IncomingMessage & ServerResponse
 * backed by an in-memory Duplex stream (no TCP socket required).
 */
function invokeExpress(app, method, url, body = null) {
  return new Promise((resolve, reject) => {
    const payload = body !== null ? Buffer.from(JSON.stringify(body), 'utf8') : null;

    const socket = new Duplex({
      read() {},
      write(_chunk, _enc, cb) {
        cb();
      },
    });

    const req = new http.IncomingMessage(socket);
    req.method = method;
    req.url = url;
    req.headers = {
      'content-type': 'application/json',
      ...(payload ? { 'content-length': String(payload.length) } : {}),
    };
    if (payload) {
      req.push(payload);
    }
    req.push(null);

    const res = new http.ServerResponse(req);
    const chunks = [];
    const origWrite = res.write.bind(res);
    const origEnd = res.end.bind(res);

    res.write = (chunk, encoding, cb) => {
      if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, encoding));
      return origWrite(chunk, encoding, cb);
    };

    res.end = (chunk, encoding, cb) => {
      if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, encoding));
      origEnd(chunk, encoding, cb);
      const raw = Buffer.concat(chunks).toString('utf8');
      const bodyStart = raw.indexOf('\r\n\r\n');
      const bodyStr = bodyStart >= 0 ? raw.slice(bodyStart + 4) : raw;
      let json = null;
      try {
        json = bodyStr ? JSON.parse(bodyStr) : null;
      } catch {
        json = bodyStr;
      }
      resolve({ status: res.statusCode, body: json });
    };

    res.assignSocket(socket);
    app.handle(req, res, reject);
  });
}

describe('Nexora AI Engine Unit & Integration Tests', () => {
  it('Stage 2 (Input Processing): cleans text, tokenizes, and extracts INR/Lakh budgets + vs-split alternatives', () => {
    const result = processInput({
      description: '  Compare   iPhone 16 Pro vs OnePlus 13 under ₹80,000 for travel photography  ',
      alternatives: [],
      preferences: 'avoid bloatware, prioritize camera and battery',
    });

    assert.equal(result.entities.alternatives.length, 2);
    assert.deepEqual(result.entities.alternatives, ['iPhone 16 Pro', 'OnePlus 13']);
    assert.equal(result.entities.budget?.amount, 80000);
    assert.equal(result.entities.budget?.currency, '₹');
    assert.ok(result.tokens.meaningfulCount > 4);
    assert.ok(result.entities.constraints.includes('bloatware'));

    const carInput = processInput({
      description: 'Buying an SUV under 18 lakh for city commute',
      alternatives: ['Tata Nexon EV', 'Hyundai Creta'],
    });
    assert.equal(carInput.entities.budget?.amount, 1800000);
    assert.equal(carInput.entities.budget?.currency, '₹');
  });

  it('Stage 3 (NLP Processing): recognizes smartphone domain & boosts mentioned criteria weights', () => {
    const input = processInput({
      description: 'Need a flagship smartphone with amazing camera quality and all-day battery under $1000',
      alternatives: ['iPhone 16 Pro', 'Google Pixel 9 Pro'],
      preferences: 'best photo zoom and battery life',
    });

    const nlp = processNLP(input);
    assert.equal(nlp.intent.domain, 'smartphone');
    assert.equal(nlp.criteriaMode, 'ai_extracted');
    const camera = nlp.criteria.find((c) => c.key === 'camera');
    assert.ok(camera.weight > 8, `Expected camera weight > 8, got ${camera.weight}`);
    assert.ok(nlp.nlpAdjustments.length > 0);
  });

  it('Stage 5 (Weighted Scoring): normalizes weights to 100% and ranks alternatives accurately', () => {
    const scoring = computeWeightedScoring({
      analyzedAlternatives: [
        { name: 'Option A', userRating: 4.5, scores: { quality: 90, cost: 50 } },
        { name: 'Option B', userRating: 4.6, scores: { quality: 70, cost: 95 } },
      ],
      criteria: [
        { key: 'quality', label: 'Quality', weight: 8 },
        { key: 'cost', label: 'Cost', weight: 2 },
      ],
    });

    const sumPct = scoring.criteria.reduce((s, c) => s + c.weightPercent, 0);
    assert.ok(Math.abs(sumPct - 100) < 0.2);
    assert.equal(scoring.rankedAlternatives[0].name, 'Option A');
    assert.equal(scoring.rankedAlternatives[0].weightedScore, 82);
    assert.equal(scoring.rankedAlternatives[1].weightedScore, 75);
  });

  it('End-to-End Pipeline: researches Indian smartphones, Indian EVs, and Indian career paths', async () => {
    const phoneAnalysis = await runDecisionPipeline({
      alternatives: ['iPhone 16 Pro', 'OnePlus 13'],
      description: 'Looking for maximum battery endurance and value under ₹75,000',
      preferences: 'fast charging and battery life',
      options: { enableWebResearch: false },
    });

    assert.equal(phoneAnalysis.domain, 'smartphone');
    assert.equal(phoneAnalysis.alternatives.length, 2);
    assert.equal(phoneAnalysis.recommendation.recommendedOption, 'OnePlus 13');
    assert.equal(phoneAnalysis.pipelineTrace.inputProcessing.extractedBudget.amount, 75000);
    assert.ok(phoneAnalysis.alternatives.some((a) => a.priceEstimate.includes('₹')));

    const evAnalysis = await runDecisionPipeline({
      alternatives: ['Tata Nexon EV', 'MG Windsor EV', 'Hyundai Creta'],
      description: 'Daily commute car in India under 18 lakh with 5-star safety',
      preferences: 'safety and low running cost',
      options: { enableWebResearch: false },
    });
    assert.equal(evAnalysis.domain, 'vehicle');
    assert.equal(evAnalysis.alternatives.length, 3);
    assert.equal(evAnalysis.recommendation.recommendedOption, 'Tata Nexon.ev (45 kWh Long Range)');

    // Custom Indian career options fallback
    const customAnalysis = await runDecisionPipeline({
      alternatives: ['SDE-2 at Bengaluru Startup (₹28 LPA)', 'M.Tech CSE at IIT'],
      description: 'Evaluating career paths via GATE vs startup offer for long-term growth',
      preferences: 'growth and lifestyle',
      options: { enableWebResearch: false },
    });

    assert.equal(customAnalysis.domain, 'career');
    assert.equal(customAnalysis.alternatives.length, 2);
    assert.ok(customAnalysis.recommendation.rationale.length > 20);
  });

  it('Reweighting flips winner dynamically when criterion priorities shift', async () => {
    const initial = await runDecisionPipeline({
      alternatives: ['iPhone 16 Pro', 'OnePlus 13'],
      description: 'Compare iPhone 16 Pro and OnePlus 13',
      options: { enableWebResearch: false },
    });

    const batteryFocused = reweightAnalysis(initial, {
      performance: 1,
      camera: 1,
      battery: 10,
      display: 1,
      value: 10,
      ecosystem: 1,
    });
    assert.equal(batteryFocused.recommendation.recommendedOption, 'OnePlus 13');

    const cameraEcoFocused = reweightAnalysis(initial, {
      performance: 8,
      camera: 10,
      battery: 1,
      display: 5,
      value: 1,
      ecosystem: 10,
    });
    assert.equal(cameraEcoFocused.recommendation.recommendedOption, 'Apple iPhone 16 Pro');
  });
});

describe('Nexora AI REST API & SQLite Persistence', () => {
  let app;
  let tempDir;
  let dbInstance;

  before(async () => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nexora-test-'));
    const dbPath = path.join(tempDir, 'test.sqlite');
    const created = await createServer({ dbPath, enableSeed: false });
    app = created.app;
    dbInstance = created.db;
  });

  after(() => {
    if (dbInstance) {
      dbInstance.close();
    }
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('handles full CRUD + analyze + reweight lifecycle through Express routes & SQLite', async () => {
    const healthRes = await invokeExpress(app, 'GET', '/api/health');
    assert.equal(healthRes.status, 200);
    assert.equal(healthRes.body.status, 'ok');

    // Analyze & persist
    const analyzeRes = await invokeExpress(app, 'POST', '/api/analyze', {
      alternatives: ['AWS', 'Google Cloud'],
      description: 'Choosing a cloud platform for Kubernetes and AI pipelines',
      preferences: 'developer experience and cost efficiency',
      options: { enableWebResearch: false },
    });
    assert.equal(analyzeRes.status, 200);
    const created = analyzeRes.body;
    assert.ok(created.id);
    assert.equal(created.domain, 'cloud');

    // List history
    const histRes = await invokeExpress(app, 'GET', '/api/history');
    assert.equal(histRes.status, 200);
    assert.equal(histRes.body.items.length, 1);
    assert.equal(histRes.body.items[0].id, created.id);

    // Reweight persisted record
    const reweightRes = await invokeExpress(app, 'POST', '/api/reweight', {
      id: created.id,
      weights: { capability: 10, security: 10, dx: 1, cost: 1 },
      persist: true,
    });
    assert.equal(reweightRes.status, 200);
    assert.equal(reweightRes.body.recommendation.recommendedOption, 'Amazon Web Services (AWS)');

    // Delete history record
    const delRes = await invokeExpress(app, 'DELETE', `/api/history/${created.id}`);
    assert.equal(delRes.status, 200);

    const afterDelRes = await invokeExpress(app, 'GET', `/api/history/${created.id}`);
    assert.equal(afterDelRes.status, 404);
  });

  it('extracts structured specs from unstructured text and runs async AI Worker jobs', async () => {
    const extracted = extractStructuredFactsFromText(
      'Vivo X200 5G launches in India at ₹65,999 with MediaTek Dimensity 9400, 6.67" LTPO AMOLED 120Hz display, 50MP Zeiss camera, and 5800 mAh battery with 90W fast charging.',
      'smartphone'
    );
    assert.equal(extracted.detectedPriceNumeric, 65999);
    assert.equal(extracted.specs['Battery Capacity'], '5800 mAh');
    assert.equal(extracted.specs['Camera'], '50MP Zeiss camera');
    assert.ok(extracted.specs['Processor / Chipset'].includes('Dimensity 9400'));

    const workerRes = await runAutonomousOptionWorker({
      optionName: 'Vivo X200',
      intentResult: { domain: 'smartphone', domainLabel: 'Smartphones', intentLabel: 'Balanced' },
      criteria: [
        { key: 'performance', label: 'Performance', weight: 8 },
        { key: 'camera', label: 'Camera', weight: 8 },
        { key: 'value', label: 'Value', weight: 8 },
      ],
      description: 'Phone under ₹70,000',
      preferences: 'camera',
      budget: { amount: 70000, currency: '₹', raw: '₹70,000' },
      enableWebResearch: false,
    });
    assert.equal(workerRes.name, 'Vivo X200');
    assert.ok(workerRes.workerLogs.length >= 2);

    // Enqueue async worker job via POST /api/jobs
    const jobCreate = await invokeExpress(app, 'POST', '/api/jobs', {
      alternatives: ['Nothing Phone 2a', 'Vivo X200'],
      description: 'Choosing a 5G phone under ₹70,000',
      options: { enableWebResearch: false },
    });
    assert.equal(jobCreate.status, 202);
    assert.ok(jobCreate.body.jobId);

    // Wait briefly for microtask worker completion
    let jobState = null;
    for (let i = 0; i < 20; i++) {
      await new Promise((r) => setTimeout(r, 25));
      const poll = await invokeExpress(app, 'GET', `/api/jobs/${jobCreate.body.jobId}`);
      jobState = poll.body;
      if (jobState.status === 'completed') break;
    }
    assert.equal(jobState.status, 'completed');
    assert.ok(jobState.result.id);
    assert.ok(jobState.logs.length >= 4);
  });

  it('personalizes MCA vs MBA based on CS vs Management background and explains why each is best', async () => {
    const clarifyRes = await invokeExpress(app, 'POST', '/api/clarify', {
      alternatives: ['MCA', 'MBA'],
      description: 'Choosing between MCA and MBA',
    });
    assert.equal(clarifyRes.status, 200);
    assert.equal(clarifyRes.body.isPairSpecific, true);
    assert.ok(clarifyRes.body.questions.length >= 3);

    // CS background (even with only background + coding answers) -> MCA must win & explain both
    const csResult = await runDecisionPipeline({
      alternatives: ['MCA', 'MBA'],
      description: 'Deciding between MCA and MBA',
      clarificationAnswers: {
        background: 'Computer Science / BCA / B.Sc CS / IT',
        coding_interest: 'I enjoy coding and want deep technical mastery',
      },
      options: { enableWebResearch: false },
    });

    assert.equal(csResult.recommendation.recommendedOption, 'MCA (Master of Computer Applications)');
    assert.equal(csResult.recommendation.optionExplanations.length, 2);
    const mcaExp = csResult.recommendation.optionExplanations.find((e) => e.name.startsWith('MCA'));
    const mbaExp = csResult.recommendation.optionExplanations.find((e) => e.name.startsWith('MBA'));
    assert.ok(mcaExp.whyBest.includes('Computer Science') || mcaExp.whyBest.includes('CS'));
    assert.ok(mbaExp.whyBest.includes('Product Management') || mbaExp.whyBest.includes('Leadership'));

    // Re-personalize to Management / Non-CS -> MBA must win
    const mgmtResult = reweightAnalysis(csResult, {}, {
      background: 'Commerce / BBA / Arts / Non-CS',
      career_goal: 'Product Manager / Business Analyst / Consulting / Finance',
      coding_interest: 'No interest in coding — prefer business, marketing, or finance',
    });
    assert.equal(mgmtResult.recommendation.recommendedOption, 'MBA (Master of Business Administration)');
    // Verify /api/analyze also honors clarificationAnswers directly over HTTP
    const mgmtAnalyzeRes = await invokeExpress(app, 'POST', '/api/analyze', {
      alternatives: ['MCA', 'MBA'],
      description: 'Deciding between MCA and MBA',
      clarificationAnswers: {
        background: 'Commerce / BBA / Arts / Non-CS',
        coding_interest: 'No interest in coding — prefer business, marketing, or finance',
      },
      saveToHistory: false,
      options: { enableWebResearch: false },
    });
    assert.equal(mgmtAnalyzeRes.status, 200);
    assert.equal(mgmtAnalyzeRes.body.recommendation.recommendedOption, 'MBA (Master of Business Administration)');

    // Verify Gemini/ChatGPT-style AI Search endpoint (/api/chat)
    const chatRes = await invokeExpress(app, 'POST', '/api/chat', {
      query: 'Compare MCA vs MBA for a CS student',
      enableWebResearch: false,
    });
    assert.equal(chatRes.status, 200);
    assert.ok(chatRes.body.reply.includes('| Feature |'));
    assert.ok(chatRes.body.reply.includes('MCA'));
    assert.ok(chatRes.body.reply.includes('MBA'));
    assert.ok(Array.isArray(chatRes.body.suggestedCompareOptions));
    assert.equal(chatRes.body.suggestedCompareOptions.length, 2);
    assert.ok(Array.isArray(chatRes.body.followUpPrompts) && chatRes.body.followUpPrompts.length >= 2);

    const bestPhoneRes = await invokeExpress(app, 'POST', '/api/chat', {
      query: 'Best 5G phone under ₹75,000',
      enableWebResearch: false,
    });
    assert.equal(bestPhoneRes.status, 200);
    assert.ok(bestPhoneRes.body.reply.includes('| Option | India Price |'));
    assert.ok(bestPhoneRes.body.reply.includes('OnePlus 13'));

    // Verify all-sector coverage: Finance, Productivity, Live Preview, and Bookmark/Notes PATCH
    const previewRes = await invokeExpress(app, 'POST', '/api/preview', {
      alternatives: ['Zerodha', 'Groww'],
      description: 'Best demat account for mutual fund SIPs in India',
    });
    assert.equal(previewRes.status, 200);
    assert.equal(previewRes.body.domain, 'finance');

    const finRes = await invokeExpress(app, 'POST', '/api/analyze', {
      alternatives: ['Zerodha', 'Groww'],
      description: 'Starting monthly Mutual Fund SIPs as a beginner in India',
      options: { enableWebResearch: false },
    });
    assert.equal(finRes.status, 200);
    assert.equal(finRes.body.domain, 'finance');

    const patchRes = await invokeExpress(app, 'PATCH', `/api/history/${finRes.body.id}`, {
      starred: true,
      userNotes: 'Final choice for monthly SIPs',
    });
    assert.equal(patchRes.status, 200);
    assert.equal(patchRes.body.starred, true);
    assert.equal(patchRes.body.userNotes, 'Final choice for monthly SIPs');

    const prodRes = await runDecisionPipeline({
      alternatives: ['Notion', 'Obsidian'],
      description: 'Local offline privacy markdown notes for developer',
      options: { enableWebResearch: false },
    });
    assert.equal(prodRes.domain, 'productivity');
  });

  it('AI Search accurately routes queries without hijacking activeAnalysis, wrong categories, or Wikipedia ordering', async () => {
    // 1. Model numbers must not cross-match in KB
    assert.equal(findCuratedMatch('Pixel 8 Pro'), null);
    assert.equal(findCuratedMatch('iPhone 15'), null);
    assert.equal(findCuratedMatch('Pixel 9 Pro')?.item?.id, 'pixel-9-pro');

    // 2. "or" inside descriptive queries must not split into bogus vs comparisons
    const nonVsOr = processInput({ description: 'Best laptop for coding or gaming', alternatives: [] });
    assert.equal(nonVsOr.entities.alternatives.length, 0);
    const choiceOr = processInput({ description: 'MCA or MBA', alternatives: [] });
    assert.deepEqual(choiceOr.entities.alternatives, ['MCA', 'MBA']);

    // 3. Active comparison must NOT hijack unrelated search queries
    const activeEv = await runDecisionPipeline({
      alternatives: ['Tata Nexon EV', 'MG Windsor EV'],
      description: 'Choosing an EV in India',
      options: { enableWebResearch: false },
    });

    const unrelatedWithBest = await invokeExpress(app, 'POST', '/api/chat', {
      query: 'What is the best DSLR camera?',
      activeAnalysis: activeEv,
      enableWebResearch: false,
    });
    assert.equal(unrelatedWithBest.status, 200);
    assert.ok(!unrelatedWithBest.body.reply.includes('Tata Nexon'));
    assert.ok(!unrelatedWithBest.body.reply.includes('iPhone 16 Pro'));

    const unrelatedWithMg = await invokeExpress(app, 'POST', '/api/chat', {
      query: '500 mg paracetamol dosage',
      activeAnalysis: activeEv,
      enableWebResearch: false,
    });
    assert.equal(unrelatedWithMg.status, 200);
    assert.ok(!unrelatedWithMg.body.reply.includes('MG Windsor EV'));

    // Explicit question about active comparison SHOULD still use Decision Context AI
    const activeAsk = await invokeExpress(app, 'POST', '/api/chat', {
      query: 'Explain the winner in this comparison',
      activeAnalysis: activeEv,
      enableWebResearch: false,
    });
    assert.equal(activeAsk.status, 200);
    assert.equal(activeAsk.body.engine, 'Nexora Decision Context AI');

    // 4. Follow-up must NOT merge unrelated new subject containing "price"
    const newTopicPrice = await invokeExpress(app, 'POST', '/api/chat', {
      query: 'OnePlus 13 price',
      history: [{ role: 'user', content: 'MCA vs MBA' }],
      enableWebResearch: false,
    });
    assert.equal(newTopicPrice.status, 200);
    assert.ok(newTopicPrice.body.reply.includes('OnePlus 13'));
    assert.ok(!newTopicPrice.body.reply.includes('MBA'));

    // 5. Vehicle sub-category filter: bike query must not return SUVs
    const bikeBest = await invokeExpress(app, 'POST', '/api/chat', {
      query: 'Best bike under 4 lakh',
      enableWebResearch: false,
    });
    assert.equal(bikeBest.status, 200);
    assert.ok(bikeBest.body.reply.includes('Himalayan 450'));
    assert.ok(!bikeBest.body.reply.includes('Nexon'));
    assert.ok(!bikeBest.body.reply.includes('Creta'));

    // 6. Query cleaning & Wikipedia pageid ordering preservation
    assert.equal(cleanSearchQuery('What is Quantum Computing?'), 'Quantum Computing');

    const originalFetch = globalThis.fetch;
    globalThis.fetch = async (url) => {
      const u = String(url);
      if (u.includes('list=search')) {
        return {
          ok: true,
          json: async () => ({
            query: {
              search: [
                { title: 'Quantum computing', snippet: 'Quantum computing uses quantum-mechanical phenomena' },
                { title: 'Classical computing', snippet: 'Classical computation model' },
              ],
            },
          }),
        };
      }
      if (u.includes('prop=extracts')) {
        assert.ok(!u.includes('titles=' + encodeURIComponent('Quantum computing|Classical computing')), 'Never combine multiple titles with rvsection=0');
        // Simulate MediaWiki returning smaller numeric pageid (Classical) before larger pageid (Quantum)
        return {
          ok: true,
          json: async () => ({
            query: {
              pages: {
                '100': {
                  pageid: 100,
                  title: 'Classical computing',
                  extract: 'Classical computing relies on binary bits.',
                  fullurl: 'https://en.wikipedia.org/wiki/Classical_computing',
                },
                '50000': {
                  pageid: 50000,
                  title: 'Quantum computing',
                  extract: 'Quantum computing is a multidisciplinary field using qubits.',
                  fullurl: 'https://en.wikipedia.org/wiki/Quantum_computing',
                },
              },
            },
          }),
        };
      }
      return { ok: false };
    };

    try {
      const wiki = await fetchWikipediaDetailed('What is Quantum Computing?');
      assert.equal(wiki?.title, 'Quantum computing');
      assert.equal(wiki?.secondary?.title, 'Classical computing');
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('extracts direct factual answers (e.g. "who is ceo of google" -> Sundar Pichai) via Infobox, Wikidata & sentence ranking', async () => {
    const intentCeo = parseQuestionIntent('who is ceo of google');
    assert.equal(intentCeo.type, 'ceo');
    assert.equal(intentCeo.targetEntity, 'google');

    const intentCm = parseQuestionIntent('who is cm of tamil nadu');
    assert.equal(intentCm.type, 'leader');
    assert.equal(intentCm.roleHint, 'chief minister');
    assert.equal(intentCm.targetEntity, 'tamil nadu');
    const cmInfobox = extractFactFromInfobox(
      '| leader_title1 = Governor\n| leader_name1 = [[R. N. Ravi]]\n| leader_title2 = Chief Minister\n| leader_name2 = [[M. K. Stalin]]',
      intentCm
    );
    assert.equal(cmInfobox?.value, 'M. K. Stalin');

    const infoboxFact = extractFactFromInfobox(
      `{{Infobox company
| name = Google
| key_people = {{plainlist|
* [[Sundar Pichai]] ([[CEO]])
* [[Ruth Porat]] ([[President]])
}}
| hq_location_city = [[Mountain View, California]]
}}`,
      intentCeo
    );
    assert.equal(infoboxFact?.value, 'Sundar Pichai');

    const originalFetch = globalThis.fetch;
    const calledUrls = [];
    globalThis.fetch = async (url, init) => {
      const u = String(url);
      calledUrls.push(u);
      if (u.includes('aiplatform.googleapis.com')) {
        const parsedBody = JSON.parse(init?.body || '{}');
        assert.deepEqual(parsedBody.tools, [{ google_search: {} }]);
        return {
          ok: true,
          json: async () => ({
            candidates: [
              {
                content: { parts: [{ text: 'Sundar Pichai is the CEO of Google and Alphabet Inc.' }] },
                groundingMetadata: {
                  groundingChunks: [{ web: { title: 'Alphabet Leadership', uri: 'https://abc.xyz/leadership' } }],
                },
              },
            ],
          }),
        };
      }
      return { ok: false };
    };

    try {
      const res = await invokeExpress(app, 'POST', '/api/chat', {
        query: 'who is ceo of google',
        enableWebResearch: true,
        llmConfig: { provider: 'gemini', apiKey: 'AQ.test_express_key' },
      });
      assert.equal(res.status, 200);
      assert.ok(res.body.reply.includes('Sundar Pichai'));
      assert.ok(res.body.engine.includes('Google Gemini'));
      assert.ok(res.body.sources.some((s) => s.url === 'https://abc.xyz/leadership'));
      assert.ok(!calledUrls.some((u) => u.includes('wikipedia.org')), 'Search engine must not call Wikipedia');
    } finally {
      globalThis.fetch = originalFetch;
    }

    // Also verify without-key search engine never calls Wikipedia
    const noKeyUrls = [];
    globalThis.fetch = async (url) => {
      noKeyUrls.push(String(url));
      return { ok: false };
    };
    try {
      await invokeExpress(app, 'POST', '/api/chat', {
        query: 'who is ceo of google',
        enableWebResearch: true,
      });
      assert.ok(!noKeyUrls.some((u) => u.includes('wikipedia.org')), 'Without-key chat search must not call Wikipedia');
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('routes AQ. Vertex AI Express keys and AIza AI Studio keys to their matching Gemini endpoints', () => {
    const expressReq = buildGeminiRequest({
      apiKey: 'AQ.test_express_key_123',
      text: 'Hello',
    });
    assert.equal(expressReq.isExpressMode, true);
    assert.ok(expressReq.url.startsWith('https://aiplatform.googleapis.com/v1/publishers/google/models/'));
    assert.equal(expressReq.body.contents[0].role, 'user');

    const studioReq = buildGeminiRequest({
      apiKey: 'AIzaTestStudioKey123',
      text: 'Hello',
    });
    assert.equal(studioReq.isExpressMode, false);
    assert.ok(studioReq.url.startsWith('https://generativelanguage.googleapis.com/v1beta/models/'));
  });

  it('synthesizes live answers from StackOverflow answers, OpenAlex & Wikidata when Wikipedia has no direct hit', async () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = async (url) => {
      const u = String(url);
      if (u.includes('api.stackexchange.com/2.3/search/advanced')) {
        return {
          ok: true,
          json: async () => ({
            items: [
              {
                title: 'How to fix React state not updating immediately',
                link: 'https://stackoverflow.com/questions/12345',
                score: 42,
                accepted_answer_id: 999,
              },
            ],
          }),
        };
      }
      if (u.includes('api.stackexchange.com/2.3/answers/999')) {
        return {
          ok: true,
          json: async () => ({
            items: [
              {
                body: '<p>React setState updates are asynchronous; use a functional updater or <code>useEffect</code> to observe updated state.</p>',
              },
            ],
          }),
        };
      }
      if (u.includes('api.openalex.org')) {
        return { ok: true, json: async () => ({ results: [] }) };
      }
      if (u.includes('wikidata.org') && u.includes('wbsearchentities')) {
        return { ok: true, json: async () => ({ search: [] }) };
      }
      return { ok: false };
    };

    try {
      const res = await invokeExpress(app, 'POST', '/api/chat', {
        query: 'how to fix react state not updating',
        enableWebResearch: true,
      });
      assert.equal(res.status, 200);
      assert.ok(res.body.reply.includes('StackOverflow'));
      assert.ok(res.body.reply.includes('functional updater'));
      assert.ok(res.body.sources.some((s) => s.url.includes('stackoverflow.com')));
    } finally {
      globalThis.fetch = originalFetch;
    }

    // /api/test-llm rejects missing key cleanly
    const testMissing = await invokeExpress(app, 'POST', '/api/test-llm', {
      provider: 'gemini',
      apiKey: '',
    });
    assert.equal(testMissing.status, 400);
    assert.equal(testMissing.body.ok, false);
  });
});

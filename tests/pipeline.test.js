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
import {
  cleanSearchQuery,
  fetchWikipediaDetailed,
  parseQuestionIntent,
  extractFactFromInfobox,
  fetchOpenAlexKnowledge,
  fetchCrossrefWorks,
  fetchPubMedArticles,
  buildVerifiedCitations,
  clearWebSearchCache,
} from '../server/engine/webSearch.js';
import { DecisionDatabase } from '../server/db/database.js';
import { validateCriteria } from '../server/engine/criteriaValidator.js';
import { APPLICABILITY_STATE } from '../server/engine/applicabilityEngine.js';
import { analyzeIntent } from '../server/engine/intentAnalyzer.js';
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
      allowHalfOpen: true,
      autoDestroy: false,
      read() {},
      write(_chunk, _enc, cb) {
        cb();
      },
    });
    // Prevent Node 24 IncomingMessage EOF from tearing down the mock socket before SSE/streaming finishes
    socket.destroy = () => {};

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

  it('matches curated knowledge base safely, parses comparison inputs cleanly, and preserves Wikipedia ordering', async () => {
    // 1. Model numbers must not cross-match in KB
    assert.equal(findCuratedMatch('Pixel 8 Pro'), null);
    assert.equal(findCuratedMatch('iPhone 15'), null);
    assert.equal(findCuratedMatch('Pixel 9 Pro')?.item?.id, 'pixel-9-pro');

    // 2. "or" inside descriptive queries must not split into bogus vs comparisons
    const nonVsOr = processInput({ description: 'Best laptop for coding or gaming', alternatives: [] });
    assert.equal(nonVsOr.entities.alternatives.length, 0);
    const choiceOr = processInput({ description: 'MCA or MBA', alternatives: [] });
    assert.deepEqual(choiceOr.entities.alternatives, ['MCA', 'MBA']);

    // 3. Query cleaning & Wikipedia pageid ordering preservation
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

  it('validates /api/test-llm rejects missing or client-supplied API keys', async () => {
    // /api/test-llm rejects missing key cleanly
    const testMissing = await invokeExpress(app, 'POST', '/api/test-llm', {
      provider: 'gemini',
      apiKey: '',
    });
    assert.equal(testMissing.status, 400);
    assert.equal(testMissing.body.ok, false);

    // /api/test-llm must ignore client-supplied apiKey when server env var is absent
    const testClientKey = await invokeExpress(app, 'POST', '/api/test-llm', {
      provider: 'gemini',
      apiKey: 'AIzaClientKeyMustBeIgnored',
    });
    assert.equal(testClientKey.status, 400);
    assert.equal(testClientKey.body.ok, false);
  });

  it('preserves SQLite schema v2 via safe migrations without deleting existing decisions', async () => {
    // 1. Verify active DB schema version and /api/health configuredProviders structure
    assert.equal(dbInstance.getSchemaVersion(), 2);
    const healthRes = await invokeExpress(app, 'GET', '/api/health');
    assert.equal(healthRes.status, 200);
    assert.equal(healthRes.body.schemaVersion, 2);
    assert.equal(typeof healthRes.body.configuredProviders?.gemini, 'boolean');
    assert.equal(typeof healthRes.body.configuredProviders?.openai, 'boolean');
    assert.equal(typeof healthRes.body.configuredProviders?.ollama, 'boolean');
    // Ensure no secret string is leaked in /api/health
    assert.ok(!JSON.stringify(healthRes.body).includes('AIza'));
    assert.ok(!JSON.stringify(healthRes.body).includes('sk-'));

    // 2. Verify safe migration on a pre-existing v1 decisions table preserves rows
    const v1DbPath = path.join(os.tmpdir(), `nexora-v1-mig-${Date.now()}.sqlite`);
    const { DatabaseSync } = await import('node:sqlite');
    const raw = new DatabaseSync(v1DbPath);
    raw.exec(`
      CREATE TABLE decisions (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        domain TEXT NOT NULL,
        domain_label TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        preferences TEXT NOT NULL DEFAULT '',
        alternatives_json TEXT NOT NULL,
        recommended_option TEXT NOT NULL,
        recommended_score REAL NOT NULL,
        confidence_percent INTEGER NOT NULL,
        full_result_json TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      INSERT INTO decisions VALUES (
        'legacy_1', 'Legacy Decision', 'general', 'General', '', '', '["A","B"]',
        'A', 80.5, 85, '{}', '2025-01-01T00:00:00.000Z', '2025-01-01T00:00:00.000Z'
      );
    `);
    raw.close();

    const migrated = new DecisionDatabase(v1DbPath);
    assert.equal(migrated.getSchemaVersion(), 2);
    const legacyList = migrated.listDecisions();
    assert.equal(legacyList.length, 1);
    assert.equal(legacyList[0]?.title, 'Legacy Decision');
    migrated.close();
    try {
      fs.unlinkSync(v1DbPath);
    } catch {}
  });

  it('detects all reference categories, normalizes weights to 100%, and produces real-world guidance + awards without fabricating prices', async () => {
    const categories = [
      { alts: ['iPhone 16', 'Pixel 9'], desc: 'Best 5G smartphone with great camera and battery', expected: 'smartphone' },
      { alts: ['MacBook Air M3', 'ThinkPad X1 Carbon'], desc: 'Need a portable laptop with good GPU and RAM', expected: 'laptop' },
      { alts: ['Honda City', 'Hyundai Verna'], desc: 'Comparing sedan cars for family mileage and safety', expected: 'vehicle' },
      { alts: ['Royal Enfield Himalayan 450', 'Metro Rail Pass'], desc: 'Daily bike vs public transport commute mileage', expected: 'transportation' },
      { alts: ['MCA', 'MBA'], desc: 'Postgraduate degree fees and placement opportunities', expected: 'education' },
      { alts: ['Data Scientist Role', 'Product Manager Role'], desc: 'Career growth, salary potential, and work-life balance', expected: 'career' },
    ];

    for (const tc of categories) {
      const processed = processInput({ alternatives: tc.alts, description: tc.desc, preferences: '' });
      const nlp = processNLP(processed);
      assert.equal(nlp.intent.domain, tc.expected, `Expected category ${tc.expected} for ${tc.alts.join(' vs ')}`);
      const scored = computeWeightedScoring({ analyzedAlternatives: [], criteria: nlp.criteria });
      const weightSum = scored.criteria.reduce((s, c) => s + Number(c.weightPercent ?? 0), 0);
      assert.ok(Math.abs(weightSum - 100) <= 0.3, `Weights must sum to ~100% for ${tc.expected} (got ${weightSum})`);
      for (const c of nlp.criteria) {
        assert.ok(c.whyItMatters && c.whyItMatters.length > 5, `Criterion ${c.label} missing whyItMatters`);
        assert.ok(c.weightReason && c.weightReason.length > 5, `Criterion ${c.label} missing weightReason`);
      }
      assert.ok(Array.isArray(nlp.statedAssumptions) && nlp.statedAssumptions.length >= 1);
    }

    // Check full pipeline produces Step 9/10/11/13 fields and never fabricates price on unknown option
    const res = await runDecisionPipeline({
      alternatives: ['Custom Unknown Phone Alpha', 'iPhone 16'],
      description: 'Compare phone under ₹80,000 for camera and battery',
      preferences: 'camera, battery',
      options: { enableWebResearch: false, saveToHistory: false },
    });

    assert.equal(res.domain, 'smartphone');
    assert.ok(res.recommendation.awards?.bestOverall);
    assert.ok(res.recommendation.awards?.bestForUserPriorities);
    assert.ok(res.recommendation.evidenceSummary);

    const customOpt = res.alternatives.find((a) => a.name === 'Custom Unknown Phone Alpha');
    assert.ok(
      customOpt.priceEstimate.startsWith('Unavailable'),
      `Expected non-fabricated price, got ${customOpt.priceEstimate}`
    );
    assert.ok(Array.isArray(customOpt.analysis?.realWorldGuidance) && customOpt.analysis.realWorldGuidance.length >= 2);
    assert.ok(Array.isArray(customOpt.analysis?.limitations) && customOpt.analysis.limitations.length >= 1);
    assert.ok(customOpt.analysis?.suitability);
    assert.ok(customOpt.analysis?.longTermValue);
    assert.ok(customOpt.analysis?.whenBetterChoice);
  });

  it('verifies OpenAlex, Crossref, and PubMed academic citations with DOI, authors, year, and outdated flag', async () => {
    clearWebSearchCache();
    const originalFetch = globalThis.fetch;
    globalThis.fetch = async (url) => {
      const u = String(url);
      if (u.includes('api.openalex.org')) {
        return {
          ok: true,
          json: async () => ({
            results: [
              {
                title: 'Solid-State Batteries for Electric Vehicles',
                publication_year: 2024,
                doi: 'https://doi.org/10.1000/ev.2024',
                authorships: [{ author: { display_name: 'Jane Doe' } }, { author: { display_name: 'Alan Smith' } }],
                primary_location: { source: { display_name: 'Journal of Power Sources' } },
                abstract_inverted_index: { Solid: [0], state: [1], batteries: [2], improve: [3], safety: [4] },
              },
            ],
          }),
        };
      }
      if (u.includes('api.crossref.org')) {
        return {
          ok: true,
          json: async () => ({
            message: {
              items: [
                {
                  title: ['Legacy Lithium-Ion Aging Study'],
                  DOI: '10.1000/old.2015',
                  published: { 'date-parts': [[2015]] },
                  author: [{ given: 'Bob', family: 'Lee' }],
                  'container-title': ['Electrochimica Acta'],
                  URL: 'https://doi.org/10.1000/old.2015',
                },
              ],
            },
          }),
        };
      }
      if (u.includes('esearch.fcgi')) {
        return {
          ok: true,
          json: async () => ({ esearchresult: { idlist: ['39123456'] } }),
        };
      }
      if (u.includes('esummary.fcgi')) {
        return {
          ok: true,
          json: async () => ({
            result: {
              '39123456': {
                title: 'Clinical Trial of Vitamin D Supplementation.',
                pubdate: '2023 May',
                authors: [{ name: 'Patel R' }],
                articleids: [{ idtype: 'doi', value: '10.1001/jama.2023.1234' }],
                source: 'JAMA',
              },
            },
          }),
        };
      }
      return { ok: false };
    };

    try {
      const oa = await fetchOpenAlexKnowledge('solid state batteries');
      assert.equal(oa.length, 1);
      assert.equal(oa[0].year, 2024);
      assert.equal(oa[0].doi, '10.1000/ev.2024');
      assert.equal(oa[0].isOutdated, false);
      assert.deepEqual(oa[0].authors, ['Jane Doe', 'Alan Smith']);

      const cr = await fetchCrossrefWorks('lithium ion battery aging');
      assert.equal(cr.length, 1);
      assert.equal(cr[0].year, 2015);
      assert.equal(cr[0].doi, '10.1000/old.2015');
      assert.equal(cr[0].isOutdated, true);

      const pm = await fetchPubMedArticles('vitamin d clinical trial');
      assert.equal(pm.length, 1);
      assert.equal(pm[0].pmid, '39123456');
      assert.equal(pm[0].year, 2023);
      assert.equal(pm[0].doi, '10.1001/jama.2023.1234');

      const citations = buildVerifiedCitations({ openAlex: oa, crossref: cr, pubmed: pm });
      assert.equal(citations.length, 3);
      assert.ok(citations.every((c) => c.title && c.url && c.supportsClaim));
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('generates query- and comparison-specific metrics, tailored /api/clarify questions, and Personalize reweighting', async () => {
    // 1. Sub-domain metrics: PostgreSQL vs MongoDB -> database-specific criteria
    const dbInput = processInput({
      alternatives: ['PostgreSQL', 'MongoDB'],
      description: 'Backend database for high-write IoT telemetry and analytics under $100',
      preferences: 'ACID consistency, horizontal scaling',
    });
    const dbNlp = processNLP(dbInput);
    assert.equal(dbNlp.intent.domain, 'cloud');
    assert.equal(dbNlp.intent.subDomain, 'database');
    assert.ok(dbNlp.criteria.some((c) => c.key === 'acid' && c.label.includes('ACID')));
    assert.ok(dbNlp.criteria.some((c) => c.key === 'scaling' && c.label.includes('Scaling')));
    assert.ok(dbNlp.criteria.some((c) => c.whyItMatters.includes('IoT telemetry')));

    // 2. Topic profile & dynamic general criteria (never generic boilerplate)
    const coffeeInput = processInput({
      alternatives: ['Nespresso Vertuo', 'Bodum French Press'],
      description: 'Morning coffee for easy weekday cleanup under ₹15,000',
      preferences: 'avoid expensive pods',
    });
    const coffeeNlp = processNLP(coffeeInput);
    assert.equal(coffeeNlp.intent.subDomain, 'coffee_brewing');
    assert.ok(coffeeNlp.criteria.some((c) => c.label.includes('Crema') || c.label.includes('Cleanup')));

    const nicheInput = processInput({
      alternatives: ['Nikon Z6 III', 'Canon EOS R6 II'],
      description: 'Mirrorless body for wildlife tracking with dual card slots',
      preferences: 'avoid overheating issues',
    });
    const nicheNlp = processNLP(nicheInput);
    assert.equal(nicheNlp.intent.domain, 'general');
    assert.ok(
      nicheNlp.criteria.some((c) => c.label.includes('Wildlife Tracking') || c.label.includes('Constraint Fit')),
      `Expected query-derived criteria labels, got: ${nicheNlp.criteria.map((c) => c.label).join(', ')}`
    );

    // 3. /api/clarify skips already-stated budget/gaming and names compared options
    const phoneClarify = await invokeExpress(app, 'POST', '/api/clarify', {
      alternatives: ['iPhone 16', 'OnePlus 13'],
      description: '5G phone under ₹80,000 for BGMI gaming',
      preferences: 'fast charging',
      useLlmRefine: false,
    });
    assert.equal(phoneClarify.status, 200);
    assert.ok(phoneClarify.body.detectedContext.some((d) => d.includes('80,000')));
    assert.ok(phoneClarify.body.questions.every((q) => q.id !== 'budget_band'), 'Must skip already-provided budget question');
    assert.ok(
      phoneClarify.body.questions.some((q) => q.question.includes('iPhone 16') && q.question.includes('OnePlus 13')),
      'Questions must name the compared options'
    );
    assert.ok(phoneClarify.body.questions.every((q) => Array.isArray(q.affectsCriteria) && q.affectsCriteria.length >= 1));

    // 4. End-to-end Personalize answer boosts affected metric weight cleanly without compounding
    const dbAnalysis = await runDecisionPipeline({
      alternatives: ['PostgreSQL', 'MongoDB'],
      description: 'Database for flexible JSON catalog',
      options: { enableWebResearch: false, saveToHistory: false },
    });
    assert.ok(dbAnalysis.followUpQuestions.some((q) => q.question.includes('PostgreSQL') && q.question.includes('MongoDB')));
    const baseAcid = dbAnalysis.baseCriteria.find((c) => c.key === 'acid')?.weight;
    const baseSchema = dbAnalysis.baseCriteria.find((c) => c.key === 'schema')?.weight;

    const repersonalizedAcid = reweightAnalysis(dbAnalysis, {}, {
      consistency_vs_flexibility: 'Strict ACID transactions, foreign keys & complex SQL joins',
    });
    const nextAcid = repersonalizedAcid.criteria.find((c) => c.key === 'acid')?.weight;
    assert.ok(nextAcid > baseAcid, `Expected ACID weight (${nextAcid}) > base (${baseAcid})`);

    const repersonalizedSchema = reweightAnalysis(repersonalizedAcid, {}, {
      consistency_vs_flexibility: 'Flexible JSON / nested documents & rapid schema evolution',
    });
    assert.equal(
      repersonalizedSchema.criteria.find((c) => c.key === 'acid')?.weight,
      baseAcid,
      'Re-personalizing must reset prior answer boost cleanly without compounding'
    );
    assert.ok(
      repersonalizedSchema.criteria.find((c) => c.key === 'schema')?.weight > baseSchema,
      'Expected Schema weight to increase when switching Personalize answer'
    );
  });

  it('Query-Adaptive Engine generates benchmark query criteria, filters noise, enforces hard constraints, and handles N/A + unknown scores cleanly', async () => {
    // Benchmark A: High-write IoT telemetry database
    const iotRes = await runDecisionPipeline({
      alternatives: ['PostgreSQL', 'MongoDB'],
      description: 'PostgreSQL vs MongoDB for high-write IoT telemetry',
      options: { enableWebResearch: false, saveToHistory: false },
    });
    const iotKeys = iotRes.criteria.map((c) => c.key);
    assert.ok(iotKeys.includes('write_throughput'));
    assert.ok(iotKeys.includes('time_series_handling'));
    assert.ok(iotKeys.includes('storage_efficiency'));
    assert.ok(!iotKeys.includes('ui_appearance'), 'Irrelevant Admin GUI Appearance must be excluded');
    assert.ok(!iotKeys.includes('general_popularity'), 'Irrelevant General Popularity must be excluded');
    assert.ok(iotRes.criteriaAudit.excluded.some((e) => e.key === 'ui_appearance'));
    assert.ok(iotRes.intentAnalysis.explicitInformation.intendedUseCase);

    // Benchmark B: MCA vs MBA after BSc Computer Science
    const degreeRes = await runDecisionPipeline({
      alternatives: ['MCA', 'MBA'],
      description: 'MCA vs MBA after BSc Computer Science',
      options: { enableWebResearch: false, saveToHistory: false },
    });
    const degKeys = degreeRes.criteria.map((c) => c.key);
    assert.ok(degKeys.includes('eligibility'));
    assert.ok(degKeys.includes('curriculum'));
    assert.ok(degKeys.includes('entrance_exams'));
    assert.ok(degKeys.includes('placements'));
    assert.ok(degKeys.includes('financial'));

    // Benchmark C: Photography-focused smartphone comparison
    const photoRes = await runDecisionPipeline({
      alternatives: ['iPhone 16 Pro', 'Google Pixel 9 Pro'],
      description: 'Best smartphone for photography, portrait and low-light',
      options: { enableWebResearch: false, saveToHistory: false },
    });
    const photoKeys = photoRes.criteria.map((c) => c.key);
    assert.ok(photoKeys.includes('low_light'));
    assert.ok(photoKeys.includes('stabilization'));
    assert.ok(photoKeys.includes('portrait_zoom'));
    assert.ok(!photoKeys.includes('gaming_fps'), 'Unrequested Heavy 3D Gaming FPS must be excluded for photography query');

    // Criteria Validator: semantic duplicates, vague labels, global NOT_APPLICABLE
    const val = validateCriteria({
      criteria: [
        { key: 'misc', label: 'Misc' },
        { key: 'fees_1', label: 'Course Tuition Fees' },
        { key: 'fees_2', label: 'Course Tuition Fees Cost' },
        { key: 'ev_charge', label: 'EV Charging Network' },
        { key: 'safety', label: 'Crash Safety Rating' },
      ],
      applicabilityMatrix: {
        CarA: { ev_charge: { state: APPLICABILITY_STATE.NOT_APPLICABLE }, safety: { state: APPLICABILITY_STATE.APPLICABLE } },
        CarB: { ev_charge: { state: APPLICABILITY_STATE.NOT_APPLICABLE }, safety: { state: APPLICABILITY_STATE.APPLICABLE } },
      },
    });
    assert.deepEqual(
      val.validCriteria.map((c) => c.key),
      ['fees_1', 'safety']
    );
    assert.equal(val.rejectedCriteria.length, 3);

    // Scoring Engine: N/A excluded (not zeroed), unknown not zeroed, hard constraint violation demotes violator,
    // and Preference Score / Evidence Coverage / Evidence Confidence remain distinct
    const scoreCheck = computeWeightedScoring({
      analyzedAlternatives: [
        {
          name: 'CompliantPhone',
          evidenceStatus: 'verified_kb',
          specs: { Camera: '50MP', Battery: '5000mAh' },
          scores: { quality: 80, ev_port: null },
        },
        {
          name: 'ViolatingPhone',
          evidenceStatus: 'estimated_heuristic',
          specs: {},
          scores: { quality: 95, ev_port: 99 },
        },
      ],
      criteria: [
        { key: 'quality', label: 'Quality', weight: 5 },
        { key: 'ev_port', label: 'EV Charge Port', weight: 5 },
      ],
      applicabilityMatrix: {
        CompliantPhone: {
          quality: { state: APPLICABILITY_STATE.APPLICABLE },
          ev_port: { state: APPLICABILITY_STATE.NOT_APPLICABLE, reason: 'Phone metric N/A' },
        },
        ViolatingPhone: {
          quality: { state: APPLICABILITY_STATE.UNKNOWN },
          ev_port: { state: APPLICABILITY_STATE.APPLICABLE },
        },
      },
      constraintResultsByAlt: {
        CompliantPhone: { status: 'satisfied', hasViolation: false, violations: [] },
        ViolatingPhone: {
          status: 'violated',
          hasViolation: true,
          violations: [{ constraintId: 'hard_max_budget', label: 'Max budget ₹50,000', reason: 'Exceeds cap' }],
        },
      },
    });
    const compliant = scoreCheck.rankedAlternatives.find((a) => a.name === 'CompliantPhone');
    const violator = scoreCheck.rankedAlternatives.find((a) => a.name === 'ViolatingPhone');
    assert.equal(compliant.rank, 1, 'Compliant alternative must outrank hard-constraint violator');
    assert.equal(compliant.weightedScore, 80, 'N/A criterion must be excluded from denominator, never treated as 0');
    assert.equal(compliant.breakdown.ev_port.rawScore, null);
    assert.equal(violator.hasHardConstraintViolation, true);
    assert.ok(compliant.evidenceConfidencePercent > violator.evidenceConfidencePercent);
    assert.equal(typeof compliant.preferenceScore, 'number');
    assert.equal(typeof compliant.evidenceCoveragePercent, 'number');

    // Intent explicit vs unknown separation + /api/clarify Criteria Review payload
    const intentOnly = analyzeIntent({
      inputStage: processInput({ alternatives: ['Opt1', 'Opt2'], description: 'Simple option choice' }),
    });
    assert.equal(intentOnly.explicitInformation.budget, null);
    assert.ok(intentOnly.unknownInformation.some((u) => u.key === 'budget'));

    const clarifyReviewRes = await invokeExpress(app, 'POST', '/api/clarify', {
      alternatives: ['PostgreSQL', 'MongoDB'],
      description: 'PostgreSQL vs MongoDB for high-write IoT telemetry under $150',
      useLlmRefine: false,
    });
    assert.equal(clarifyReviewRes.status, 200);
    assert.ok(clarifyReviewRes.body.criteriaPreview?.selected?.length >= 4);
    assert.ok(clarifyReviewRes.body.criteriaPreview?.excluded?.some((e) => e.key === 'ui_appearance'));
    assert.ok(clarifyReviewRes.body.constraintSummary?.hardConstraints?.length >= 1);
    assert.equal(clarifyReviewRes.body.skipSuggested, true);
  });

  it('executes all 4 AI Worker models (Auto Hybrid, Google Gemini, ChatGPT OpenAI, Autonomous Worker) accurately', async () => {
    const prevGem = process.env.GEMINI_API_KEY;
    const prevOpenAi = process.env.OPENAI_API_KEY;
    const originalFetch = globalThis.fetch;

    const mockPayload = (namePrefix) =>
      JSON.stringify({
        alternatives: [
          {
            name: 'PostgreSQL',
            category: 'Relational DB',
            summary: `${namePrefix} summary for PostgreSQL in high-write IoT workloads.`,
            priceEstimate: '$120/mo managed',
            userRating: 4.7,
            specs: { Engine: 'MVCC + WAL', Extension: 'TimescaleDB' },
            scores: { throughput: 88, timeseries: 90, replication: 86, efficiency: 84, ops: 80, query: 92 },
            pros: ['Strong ACID guarantees', 'TimescaleDB hypertables'],
            cons: ['Vertical write scaling tuning needed'],
            risks: ['Vacuum overhead under heavy churn'],
            benefits: ['Complex SQL analytics support'],
            missingInformation: [],
            bestFor: 'Relational + time-series workloads',
          },
          {
            name: 'MongoDB',
            category: 'Document DB',
            summary: `${namePrefix} summary for MongoDB in telemetry workloads.`,
            priceEstimate: '$140/mo Atlas',
            userRating: 4.5,
            specs: { Engine: 'WiredTiger', Sharding: 'Native' },
            scores: { throughput: 89, timeseries: 84, replication: 90, efficiency: 82, ops: 86, query: 80 },
            pros: ['Horizontal sharding built in', 'Flexible telemetry docs'],
            cons: ['Higher memory & storage footprint'],
            risks: ['Cross-shard transactions cost latency'],
            benefits: ['Fast JSON ingestion'],
            missingInformation: [],
            bestFor: 'Flexible JSON document ingestion',
          },
        ],
      });

    try {
      process.env.GEMINI_API_KEY = 'AIzaMockGeminiKeyForWorkerTest';
      process.env.OPENAI_API_KEY = 'sk-mock-openai-key-for-worker-test';

      const called = [];
      let failGemini = false;
      globalThis.fetch = async (url, init) => {
        const u = String(url);
        called.push({ url: u, body: init?.body ? JSON.parse(init.body) : null });

        if (u.includes('generativelanguage.googleapis.com')) {
          if (failGemini) {
            return { ok: false, status: 429, json: async () => ({ error: { message: 'Quota exceeded' } }) };
          }
          const reqBody = JSON.parse(init.body);
          const promptText = reqBody?.contents?.[0]?.parts?.[0]?.text || '';
          if (promptText.includes('Single word OK') || promptText.includes('Reply with the single word OK')) {
            return { ok: true, json: async () => ({ candidates: [{ content: { parts: [{ text: 'OK' }] } }] }) };
          }
          if (promptText.includes('Personalize questions')) {
            return {
              ok: true,
              json: async () => ({
                candidates: [
                  {
                    content: {
                      parts: [
                        {
                          text: '```json\n{"questions":[{"id":"gem_q1","question":"For PostgreSQL vs MongoDB IoT writes, what retention matters?","affectsCriteria":["timeseries"],"options":["90-day raw","1-year rollup"]}]}\n```',
                        },
                      ],
                    },
                  },
                ],
              }),
            };
          }
          // Return fenced JSON from Gemini to verify safeParseJsonObject
          return {
            ok: true,
            json: async () => ({
              candidates: [{ content: { parts: [{ text: '```json\n' + mockPayload('Gemini') + '\n```' }] } }],
            }),
          };
        }

        if (u.includes('api.openai.com/v1/chat/completions')) {
          const reqBody = JSON.parse(init.body);
          const msg = reqBody?.messages?.[0]?.content || '';
          if (msg === 'Say OK') {
            return { ok: true, json: async () => ({ choices: [{ message: { content: 'OK' } }] }) };
          }
          if (msg.includes('Personalize questions')) {
            return {
              ok: true,
              json: async () => ({
                choices: [
                  {
                    message: {
                      content: JSON.stringify({
                        questions: [
                          {
                            id: 'oai_q1',
                            question: 'In ChatGPT-tailored PostgreSQL vs MongoDB IoT review, shard count?',
                            affectsCriteria: ['throughput'],
                            options: ['Single cluster', 'Multi-shard'],
                          },
                          {
                            id: 'oai_q2',
                            question: 'Do you require multi-document ACID?',
                            affectsCriteria: ['query'],
                            options: ['Yes strict ACID', 'Eventual ok'],
                          },
                        ],
                      }),
                    },
                  },
                ],
              }),
            };
          }
          return {
            ok: true,
            json: async () => ({ choices: [{ message: { content: mockPayload(`ChatGPT(${reqBody.model})`) } }] }),
          };
        }

        return { ok: false };
      };

      // 1. /api/test-llm verifies all 4 options cleanly
      for (const provider of ['auto', 'gemini', 'openai', 'autonomous']) {
        const testRes = await invokeExpress(app, 'POST', '/api/test-llm', {
          provider,
          model: provider === 'openai' ? 'gpt-4o' : undefined,
        });
        assert.equal(testRes.status, 200, `${provider} test-llm must pass`);
        assert.equal(testRes.body.ok, true);
      }

      // 2. Model #2: Google Gemini explicit execution (handles fenced JSON + priceNumeric extraction)
      const gemRun = await runDecisionPipeline({
        alternatives: ['PostgreSQL', 'MongoDB'],
        description: 'High-write IoT telemetry database',
        options: { preferredProvider: 'gemini', enableWebResearch: false },
      });
      assert.equal(gemRun.researchMode, 'llm_gemini');
      const gemPg = gemRun.alternatives.find((a) => a.name === 'PostgreSQL');
      assert.ok(gemPg?.summary.includes('Gemini'));
      assert.equal(gemPg?.priceNumeric, 120);

      // 3. Model #3: ChatGPT (OpenAI) explicit execution + custom model override + /api/clarify routing
      const oaiRun = await runDecisionPipeline({
        alternatives: ['PostgreSQL', 'MongoDB'],
        description: 'High-write IoT telemetry database',
        options: { preferredProvider: 'openai', model: 'gpt-4o', enableWebResearch: false },
      });
      assert.equal(oaiRun.researchMode, 'llm_openai');
      assert.ok(oaiRun.alternatives[0].summary.includes('ChatGPT(gpt-4o)'));
      assert.ok(oaiRun.alternatives[0].dataSource.includes('ChatGPT'));

      const oaiClarify = await invokeExpress(app, 'POST', '/api/clarify', {
        alternatives: ['Notion', 'Obsidian'],
        description: 'Organizing research notes and personal wiki offline',
        preferredProvider: 'openai',
        model: 'gpt-4o',
        useLlmRefine: true,
      });
      assert.equal(oaiClarify.status, 200);
      assert.equal(oaiClarify.body.isLlmTailored, true);
      assert.ok(oaiClarify.body.questions[0].question.includes('ChatGPT-tailored'));

      // 4. Model #1: Auto Hybrid seamless failover from Gemini (429) -> ChatGPT (OpenAI)
      failGemini = true;
      const autoFailoverRun = await runDecisionPipeline({
        alternatives: ['PostgreSQL', 'MongoDB'],
        description: 'High-write IoT telemetry database',
        options: { preferredProvider: 'auto', enableWebResearch: false },
      });
      assert.equal(autoFailoverRun.researchMode, 'llm_openai');

      // 5. Model #4: Autonomous Worker skips all external LLM calls cleanly
      const callsBeforeAuto = called.length;
      const autonomousRun = await runDecisionPipeline({
        alternatives: ['PostgreSQL', 'MongoDB'],
        description: 'High-write IoT telemetry database',
        options: { preferredProvider: 'autonomous', enableWebResearch: false },
      });
      assert.equal(autonomousRun.researchMode, 'autonomous_ai_worker');
      assert.equal(called.length, callsBeforeAuto, 'Autonomous mode must not invoke Gemini/OpenAI');
    } finally {
      globalThis.fetch = originalFetch;
      if (prevGem === undefined) delete process.env.GEMINI_API_KEY;
      else process.env.GEMINI_API_KEY = prevGem;
      if (prevOpenAi === undefined) delete process.env.OPENAI_API_KEY;
      else process.env.OPENAI_API_KEY = prevOpenAi;
    }
  });

  it('Gemini Chatbot integrates multi-turn Gemini + Search Grounding, Evidence Fallback, Sessions & SSE Streaming', async () => {
    // 1. buildGeminiRequest multi-turn + systemInstruction formatting for Vertex Express & AI Studio
    const multiTurnReq = buildGeminiRequest({
      apiKey: 'AQ.vertex_express_multi_turn',
      model: 'gemini-2.5-flash',
      systemInstruction: 'Be accurate and cite sources.',
      messages: [
        { role: 'user', content: 'Compare PostgreSQL vs MongoDB' },
        { role: 'assistant', content: 'PostgreSQL is relational; MongoDB is document-oriented.' },
        { role: 'user', content: 'Which handles time-series better?' },
      ],
      useGoogleSearch: true,
    });
    assert.equal(multiTurnReq.body.contents.length, 3);
    assert.equal(multiTurnReq.body.contents[0].role, 'user');
    assert.equal(multiTurnReq.body.contents[1].role, 'model');
    assert.ok(multiTurnReq.body.contents[0].parts[0].text.includes('Be accurate and cite sources.'));
    assert.deepEqual(multiTurnReq.body.tools, [{ google_search: {} }]);

    // 2. Live Gemini chat + Google Search Grounding + multi-turn persistence
    const prevGem = process.env.GEMINI_API_KEY;
    const originalFetch = globalThis.fetch;
    try {
      process.env.GEMINI_API_KEY = 'AIzaMockGeminiChatTestKey';
      globalThis.fetch = async (url, init) => {
        const u = String(url);
        if (u.includes('generativelanguage.googleapis.com')) {
          const parsedBody = JSON.parse(init.body);
          assert.deepEqual(parsedBody.tools, [{ google_search: {} }]);
          assert.equal(parsedBody.contents[parsedBody.contents.length - 1].role, 'user');
          return {
            ok: true,
            json: async () => ({
              candidates: [
                {
                  content: {
                    parts: [
                      {
                        text: '### PostgreSQL vs MongoDB\nFor high-write IoT telemetry, **PostgreSQL + TimescaleDB** excels at structured time-bucket queries while **MongoDB Time Series** simplifies flexible JSON events.',
                      },
                    ],
                  },
                  groundingMetadata: {
                    groundingChunks: [
                      { web: { title: 'TimescaleDB Architecture', uri: 'https://docs.timescale.com/' } },
                    ],
                  },
                },
              ],
            }),
          };
        }
        return { ok: false };
      };

      const gemSession = 'gemini-live-session-1';
      const liveChatRes = await invokeExpress(app, 'POST', '/api/chat', {
        query: 'Compare PostgreSQL vs MongoDB for high-write IoT telemetry',
        history: [],
        enableWebResearch: true,
        model: 'gemini-2.5-flash',
        sessionId: gemSession,
        saveToHistory: true,
      });
      assert.equal(liveChatRes.status, 200);
      assert.equal(liveChatRes.body.geminiConnected, true);
      assert.ok(liveChatRes.body.engine.includes('Google Gemini'));
      assert.ok(liveChatRes.body.reply.includes('TimescaleDB'));
      assert.ok(liveChatRes.body.sources.some((s) => s.url === 'https://docs.timescale.com/'));
      assert.equal(liveChatRes.body.suggestedCompareOptions, undefined, 'Chatbot must stay independent of Comparison tool');

      // Verify session auto-titled & persisted in SQLite
      const sessionsRes = await invokeExpress(app, 'GET', '/api/chat-sessions');
      assert.equal(sessionsRes.status, 200);
      const found = sessionsRes.body.sessions.find((s) => s.id === gemSession);
      assert.ok(found, 'Gemini session must be listed in SQLite');
      assert.ok(found.title.includes('PostgreSQL vs MongoDB'));

      const delRes = await invokeExpress(app, 'DELETE', `/api/chat-sessions/${gemSession}`);
      assert.equal(delRes.status, 200);
      assert.equal(delRes.body.deleted, true);

      // 3. Standalone Chatbot ignores activeAnalysis (no comparison hijacking) + SSE Stream
      delete process.env.GEMINI_API_KEY;
      const calcRes = await invokeExpress(app, 'POST', '/api/chat', {
        query: 'What is 15% of 80000?',
        activeAnalysis: { alternatives: [{ name: 'FakeOptionA' }, { name: 'FakeOptionB' }] },
        enableWebResearch: false,
        saveToHistory: false,
      });
      assert.equal(calcRes.status, 200);
      assert.ok(calcRes.body.reply.includes('12,000'));
      assert.ok(!calcRes.body.reply.includes('FakeOptionA'));

      const sseRes = await invokeExpress(app, 'POST', '/api/chat/stream', {
        query: 'Calculate EMI for 10 lakh at 9% for 5 years',
        sessionId: 'gemini-sse-standalone-1',
        enableWebResearch: false,
        saveToHistory: true,
      });
      assert.equal(sseRes.status, 200);
      assert.equal(typeof sseRes.body, 'string');
      const events = sseRes.body
        .replace(/\r\n/g, '\n')
        .split('\n\n')
        .filter(Boolean)
        .map((block) => {
          const lines = block.split('\n');
          const ev = lines.find((l) => l.startsWith('event:'))?.slice(6).trim();
          const data = lines.find((l) => l.startsWith('data:'))?.slice(5).trim();
          return { event: ev, data: data ? JSON.parse(data) : null };
        });
      assert.ok(events.some((e) => e.event === 'status'));
      assert.ok(events.some((e) => e.event === 'token' && e.data?.delta));
      const doneEv = events.find((e) => e.event === 'done');
      assert.ok(doneEv?.data?.reply.includes('20,758'));
      assert.equal(doneEv?.data?.limitations?.length, 0);

      // 4. Wikipedia/Web standalone evidence lookup without noisy source-limitation wall
      clearWebSearchCache();
      globalThis.fetch = async (url) => {
        const u = String(url);
        if (u.includes('list=search')) {
          return {
            ok: true,
            json: async () => ({ query: { search: [{ title: 'Docker (software)', snippet: 'OS-level virtualization' }] } }),
          };
        }
        if (u.includes('prop=extracts')) {
          return {
            ok: true,
            json: async () => ({
              query: {
                pages: {
                  '1': {
                    pageid: 1,
                    title: 'Docker (software)',
                    extract: 'Docker is a set of platform as a service products that use OS-level virtualization to deliver software in packages called containers.',
                    fullurl: 'https://en.wikipedia.org/wiki/Docker_(software)',
                  },
                },
              },
            }),
          };
        }
        return { ok: false };
      };
      const wikiChatRes = await invokeExpress(app, 'POST', '/api/chat', {
        query: 'What is Docker?',
        enableWebResearch: true,
        saveToHistory: false,
      });
      assert.equal(wikiChatRes.status, 200);
      assert.ok(wikiChatRes.body.reply.includes('containers'));
      assert.ok(wikiChatRes.body.sources.some((s) => s.url.includes('wikipedia.org')));
      assert.equal(wikiChatRes.body.limitations.length, 0);

      // 5. Financial EMI calculator, Unit conversion & Everyday Conversation across fields
      const emiRes = await invokeExpress(app, 'POST', '/api/chat', {
        query: 'Calculate EMI for 10 lakh at 9% for 5 years',
        enableWebResearch: false,
        saveToHistory: false,
      });
      assert.equal(emiRes.status, 200);
      assert.ok(emiRes.body.reply.includes('20,758'));

      const convRes = await invokeExpress(app, 'POST', '/api/chat', {
        query: '100 km in miles',
        enableWebResearch: false,
        saveToHistory: false,
      });
      assert.equal(convRes.status, 200);
      assert.ok(convRes.body.reply.includes('62.137'));

      const thxRes = await invokeExpress(app, 'POST', '/api/chat', {
        query: 'thank you',
        enableWebResearch: false,
        saveToHistory: false,
      });
      assert.equal(thxRes.status, 200);
      assert.ok(thxRes.body.reply.toLowerCase().includes('welcome'));
      assert.equal(thxRes.body.limitations.length, 0);

      // 6. All-field Gemini live routing (coding prompt receives coding follow-up chips)
      process.env.GEMINI_API_KEY = 'AIzaMockAllFieldGeminiTest';
      globalThis.fetch = async (url) => {
        if (String(url).includes('generativelanguage.googleapis.com')) {
          return {
            ok: true,
            json: async () => ({
              candidates: [
                {
                  content: {
                    parts: [{ text: '```js\nconst retry = async (fn) => fn();\n```' }],
                  },
                },
              ],
            }),
          };
        }
        return { ok: false };
      };
      const codeChatRes = await invokeExpress(app, 'POST', '/api/chat', {
        query: 'Write an async retry function in JavaScript',
        enableWebResearch: false,
        saveToHistory: false,
      });
      assert.equal(codeChatRes.status, 200);
      assert.equal(codeChatRes.body.geminiConnected, true);
      assert.ok(codeChatRes.body.followUpPrompts.some((f) => /edge cases|complexity/i.test(f)));
    } finally {
      globalThis.fetch = originalFetch;
      if (prevGem === undefined) delete process.env.GEMINI_API_KEY;
      else process.env.GEMINI_API_KEY = prevGem;
    }
  });

  it('Comparison Accuracy & Learning Engine: extracts rich specs, learns domain priorities & suggests suitable comparisons', async () => {
    // 1. Expanded spec extraction accuracy (USD price, safety stars, OS update years)
    const richExtract = extractStructuredFactsFromText(
      'Custom Sedan priced at $28,500 features a 5-star Euro NCAP safety rating and 7 years of OS updates.',
      'vehicle'
    );
    assert.equal(richExtract.detectedPriceNumeric, 28500);
    assert.equal(richExtract.specs['Safety Rating'], '5-star Euro NCAP');
    assert.equal(richExtract.specs['Software Updates'], '7 years of OS updates');

    // 2. Save & star a smartphone comparison prioritizing battery & camera under ₹80,000
    const firstCompare = await invokeExpress(app, 'POST', '/api/analyze', {
      alternatives: ['OnePlus 13', 'iPhone 16 Pro'],
      description: 'Daily smartphone upgrade under ₹80,000',
      preferences: 'battery life and camera',
      options: { enableWebResearch: false },
      saveToHistory: true,
    });
    assert.equal(firstCompare.status, 200);
    assert.ok(firstCompare.body.id);

    // Reweight & bookmark it to reinforce learned preference
    await invokeExpress(app, 'POST', '/api/reweight', {
      id: firstCompare.body.id,
      weights: { battery: 10, camera: 9, performance: 4, display: 4, value: 6, software_updates: 4 },
      persist: true,
    });
    await invokeExpress(app, 'PATCH', `/api/history/${firstCompare.body.id}`, {
      starred: true,
      userNotes: 'Prefer strong battery + camera under 80k',
    });

    // 3. GET /api/learning-insights learns preferences & suggests missing suitable rivals + next comparisons
    const insightsRes = await invokeExpress(
      app,
      'GET',
      '/api/learning-insights?domain=smartphone&alternatives=OnePlus%2013,iPhone%2016%20Pro'
    );
    assert.equal(insightsRes.status, 200);
    assert.ok(insightsRes.body.learnedProfile.domainCount >= 1);
    const learnedKeys = insightsRes.body.learnedProfile.learnedCriteriaPriors.map((p) => p.key);
    assert.ok(learnedKeys.includes('battery') || learnedKeys.includes('camera'));
    assert.ok(Array.isArray(insightsRes.body.suitableComparisons) && insightsRes.body.suitableComparisons.length >= 1);

    // 4. Subsequent generic smartphone comparison inherits learned priorities cleanly & includes learnedInsights
    const nextCompare = await invokeExpress(app, 'POST', '/api/analyze', {
      alternatives: ['Google Pixel 9 Pro', 'Samsung Galaxy S25 Ultra'],
      description: 'Comparing flagship phones',
      preferences: '',
      options: { enableWebResearch: false },
      saveToHistory: true,
    });
    assert.equal(nextCompare.status, 200);
    assert.ok(nextCompare.body.learnedInsights?.historyCountInDomain >= 1);
    assert.ok(nextCompare.body.learnedInsights?.suitableNextComparisons?.length >= 1);
  });

  it('Universal Non-Electronics Comparison Engine: accurately classifies & compares non-electronics topics without false collisions', async () => {
    // 1. Non-electronics topic classification & topic-specific criteria
    const housingPreview = processNLP(
      processInput({
        alternatives: ['Renting a 2BHK Apartment', 'Buying an Independent Villa'],
        description: 'Family housing decision in Chennai with good commute under ₹35,000 monthly',
        preferences: 'commute, safety, long-term flexibility',
      })
    );
    assert.equal(housingPreview.intent.subDomain, 'real_estate');
    assert.equal(housingPreview.intent.domainLabel, 'Real Estate, Cities & Housing');
    assert.ok(housingPreview.criteria.some((c) => /cost|emi|rental/i.test(c.label)));
    assert.ok(housingPreview.criteria.some((c) => /commute|location/i.test(c.label)));

    const appliancePreview = processNLP(
      processInput({
        alternatives: ['Philips Digital Air Fryer', 'LG Convection Microwave'],
        description: 'Daily kitchen appliance for quick family meals and low power bills',
      })
    );
    assert.equal(appliancePreview.intent.subDomain, 'home_appliances');
    assert.equal(appliancePreview.intent.domainLabel, 'Home & Kitchen Appliances');

    const agriPreview = processNLP(
      processInput({
        alternatives: ['Organic Farming', 'Hydroponics'],
        description: 'Commercial crop farming comparing soil health, water usage, and harvest yield',
      })
    );
    assert.equal(agriPreview.intent.subDomain, 'agriculture');

    const bizPreview = processNLP(
      processInput({
        alternatives: ['Google Ads', 'Instagram Ads'],
        description: 'Small business marketing channel to get more customer leads and ROI',
      })
    );
    assert.equal(bizPreview.intent.subDomain, 'business_marketing');

    const foodPreview = processNLP(
      processInput({
        alternatives: ['Brown Rice', 'Foxtail Millets'],
        description: 'Healthy daily diet staple for fiber, protein nutrition, and better digestion',
      })
    );
    assert.equal(foodPreview.intent.subDomain, 'food_diet');

    // 2. Regression guard: former keyword collisions must NEVER hijack non-electronics queries
    const windowPreview = processNLP(
      processInput({
        alternatives: ['Double-Glazed Windows', 'UPVC Sliding Windows'],
        description: 'Bedroom soundproofing and heat insulation for home renovation',
      })
    );
    assert.notEqual(windowPreview.intent.domain, 'laptop');
    assert.notEqual(windowPreview.intent.domain, 'smartphone');

    const philosophyPreview = processNLP(
      processInput({
        alternatives: ['Nothing', 'Everything'],
        description: 'Comparing minimalist living vs having everything at hand',
      })
    );
    assert.notEqual(philosophyPreview.intent.domain, 'smartphone');

    const teaPreview = processNLP(
      processInput({
        alternatives: ['Tata Tea Gold', 'Taj Mahal Tea'],
        description: 'Daily morning tea flavor, aroma, and cost per pack',
      })
    );
    assert.notEqual(teaPreview.intent.domain, 'vehicle');
    assert.equal(teaPreview.intent.subDomain, 'food_diet');

    const medicinePreview = processNLP(
      processInput({
        alternatives: ['Paracetamol 500 mg', 'Ibuprofen 400 mg'],
        description: 'Doctor guidance on fever and headache relief tablet dosing',
      })
    );
    assert.notEqual(medicinePreview.intent.domain, 'vehicle');
    assert.notEqual(medicinePreview.intent.domain, 'smartphone');

    // 3. Full end-to-end /api/analyze for a non-electronics housing decision
    const fullHousing = await invokeExpress(app, 'POST', '/api/analyze', {
      alternatives: ['Renting a 2BHK Apartment', 'Buying an Independent Villa'],
      description: 'Relocating to Chennai for family living and daily office commute under ₹35,000 per month',
      preferences: 'monthly budget, commute convenience, flexibility to move',
      options: { enableWebResearch: false },
      saveToHistory: false,
    });
    assert.equal(fullHousing.status, 200);
    assert.equal(fullHousing.body.domainLabel, 'Real Estate, Cities & Housing');
    const totalWeight = fullHousing.body.criteria.reduce((acc, c) => acc + c.weightPercent, 0);
    assert.ok(Math.abs(totalWeight - 100) <= 0.2);
    assert.ok(fullHousing.body.recommendation.recommendedOption);
    assert.ok(!/snapdragon|5g connectivity|megapixel/i.test(JSON.stringify(fullHousing.body.criteria)));
    // Matrix attributes are tailored to the housing comparison (no electronics/generic Category boilerplate)
    const firstAltSpecs = fullHousing.body.alternatives[0]?.specs || {};
    assert.ok(firstAltSpecs['Primary Advantage (Evaluated)']);
    assert.ok(firstAltSpecs['Best Fit Context']?.toLowerCase().includes('housing') || firstAltSpecs['Best Fit Context']?.toLowerCase().includes('location'));
    assert.equal(firstAltSpecs.Category, undefined);

    // 4. Domain-specific structured attribute extractors work for non-electronics texts
    const housingExtract = extractStructuredFactsFromText(
      'Spacious 3 BHK apartment covering 1450 sq ft available at ₹28,000 monthly rent.',
      'general',
      { subDomain: 'real_estate' }
    );
    assert.equal(housingExtract.specs['Property Configuration'], '3 BHK');
    assert.equal(housingExtract.specs['Floor Area'], '1450 sq ft');

    const dietExtract = extractStructuredFactsFromText(
      '100g serving gives 12g protein, 6.5g dietary fiber and 340 kcal.',
      'general',
      { subDomain: 'food_diet' }
    );
    assert.equal(dietExtract.specs['Protein Content'], '12g protein');
    assert.equal(dietExtract.specs['Dietary Fiber'], '6.5g dietary fiber');
  });
});

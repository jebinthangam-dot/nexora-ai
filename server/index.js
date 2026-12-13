import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { DecisionDatabase } from './db/database.js';
import { runDecisionPipeline, reweightAnalysis } from './engine/pipeline.js';
import { DOMAIN_PROFILES, recognizeIntent } from './engine/nlpProcessor.js';
import { processInput } from './engine/inputProcessor.js';
import {
  generateClarifyingQuestions,
  enhanceClarifyingQuestionsWithLLM,
} from './engine/clarificationEngine.js';
import { processNLP } from './engine/nlpProcessor.js';
import { analyzeIntent } from './engine/intentAnalyzer.js';
import { generateQuerySpecificCriteria } from './engine/criteriaGenerator.js';
import { evaluateCriteriaRelevance } from './engine/relevanceEngine.js';
import { validateCriteria } from './engine/criteriaValidator.js';
import { buildConstraintProfile } from './engine/constraintEngine.js';
import { WorkerManager } from './engine/workerManager.js';
import { callGeminiAPI } from './engine/geminiClient.js';
import { runGeminiChat } from './engine/geminiChatEngine.js';
import { suggestSuitableComparisons } from './engine/learningEngine.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

export async function createServer({ dbPath, enableSeed = true } = {}) {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  const resolvedDbPath = dbPath || path.join(ROOT_DIR, 'data', 'nexora.sqlite');
  const db = new DecisionDatabase(resolvedDbPath);
  const workerManager = new WorkerManager(db);

  if (enableSeed && db.countDecisions() === 0) {
    await seedInitialDecisions(db);
  }

  // Health & AI Worker capabilities endpoint
  app.get('/api/health', async (_req, res) => {
    let ollamaModels = [];
    const ollamaUrl = process.env.OLLAMA_URL || 'http://127.0.0.1:11434';
    try {
      const r = await fetch(`${ollamaUrl}/api/tags`, { signal: AbortSignal.timeout(400) });
      if (r.ok) {
        const json = await r.json();
        ollamaModels = (json?.models || []).map((m) => m.name);
      }
    } catch {
      // Ollama not running locally
    }

    res.json({
      status: 'ok',
      service: 'Nexora AI Decision Support Engine',
      version: '1.2.0',
      schemaVersion: db.getSchemaVersion(),
      historyCount: db.countDecisions(),
      serverLlmConfigured: Boolean(process.env.OPENAI_API_KEY || process.env.GEMINI_API_KEY),
      configuredProviders: {
        gemini: Boolean(process.env.GEMINI_API_KEY),
        openai: Boolean(process.env.OPENAI_API_KEY),
        ollama: ollamaModels.length > 0,
      },
      worker: {
        autonomousWebWorker: true,
        ollamaAvailable: ollamaModels.length > 0,
        ollamaModels,
        activeJobs: workerManager.listJobs().filter((j) => j.status === 'running' || j.status === 'queued').length,
      },
    });
  });

  // Async AI Worker Job endpoints
  app.post('/api/jobs', (req, res) => {
    const payload = { ...(req.body || {}) };
    if (payload.options && typeof payload.options === 'object') {
      const { preferredProvider, model, enableWebResearch } = payload.options;
      payload.options = { preferredProvider, model, enableWebResearch };
    }
    const job = workerManager.enqueueJob(payload);
    res.status(202).json(job);
  });

  app.get('/api/jobs', (_req, res) => {
    res.json({ jobs: workerManager.listJobs() });
  });

  app.get('/api/jobs/:jobId', (req, res) => {
    const job = workerManager.getJob(req.params.jobId);
    if (!job) {
      return res.status(404).json({ error: 'Worker job not found.' });
    }
    return res.json(job);
  });

  app.get('/api/jobs/:jobId/stream', (req, res) => {
    const jobId = req.params.jobId;
    const current = workerManager.getJob(jobId);
    if (!current) {
      return res.status(404).json({ error: 'Worker job not found.' });
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const sendEvent = (eventName, data) => {
      res.write(`event: ${eventName}\ndata: ${JSON.stringify(data)}\n\n`);
    };

    sendEvent('snapshot', current);
    if (current.status === 'completed' || current.status === 'failed') {
      res.end();
      return;
    }

    const listener = (evt) => {
      sendEvent(evt.type, evt);
      if (evt.type === 'completed' || evt.type === 'failed') {
        workerManager.off(`job:${jobId}`, listener);
        res.end();
      }
    };

    workerManager.on(`job:${jobId}`, listener);
    req.on('close', () => {
      workerManager.off(`job:${jobId}`, listener);
    });
  });

  // Domain profiles & default criteria templates
  app.get('/api/domains', (_req, res) => {
    const domains = Object.values(DOMAIN_PROFILES).map((d) => ({
      id: d.id,
      label: d.label,
      defaultCriteria: d.defaultCriteria,
    }));
    res.json({ domains });
  });

  // Gemini Chatbot Session History & Multi-Session CRUD (SQLite)
  app.get('/api/chat-sessions', (_req, res) => {
    res.json({ sessions: db.listChatSessions() });
  });

  app.delete('/api/chat-sessions/:sessionId', (req, res) => {
    const deleted = db.deleteChatSession(req.params.sessionId);
    res.json({ deleted, sessionId: req.params.sessionId });
  });

  app.get('/api/chats', (req, res) => {
    const sessionId = String(req.query.sessionId || 'default');
    const messages = db.listChatMessages(sessionId);
    res.json({ sessionId, messages });
  });

  app.delete('/api/chats', (req, res) => {
    const sessionId = String(req.query.sessionId || 'default');
    const deletedCount = db.clearChatSession(sessionId);
    res.json({ cleared: true, sessionId, deletedCount });
  });

  const persistGeminiChatTurn = ({ sessionId, query, result }) => {
    db.saveChatMessage({
      sessionId,
      role: 'user',
      content: String(query || '').trim(),
    });
    db.saveChatMessage({
      sessionId,
      role: 'assistant',
      content: result.reply,
      engine: result.engine,
      sources: result.sources || [],
      meta: {
        citations: result.citations || [],
        limitations: result.limitations || [],
        geminiConnected: Boolean(result.geminiConnected),
        followUpPrompts: result.followUpPrompts || [],
      },
    });
  };

  // Standalone Gemini Chatbot Endpoint (completely independent of Comparison tool)
  app.post('/api/chat', async (req, res) => {
    try {
      const {
        query,
        history = [],
        enableWebResearch = true,
        model = null,
        sessionId = 'default',
        saveToHistory = true,
      } = req.body || {};

      const result = await runGeminiChat({
        query,
        history,
        enableWebResearch,
        llmConfig: { model },
      });

      if (saveToHistory !== false) {
        persistGeminiChatTurn({ sessionId, query, result });
      }

      res.json({ ...result, sessionId });
    } catch (err) {
      res.status(err.statusCode || 500).json({
        error: err.message || 'Gemini chat failed.',
      });
    }
  });

  // Real-time Gemini-style SSE Streaming Endpoint
  app.post('/api/chat/stream', async (req, res) => {
    const {
      query,
      history = [],
      enableWebResearch = true,
      model = null,
      sessionId = 'default',
      saveToHistory = true,
    } = req.body || {};

    if (!String(query || '').trim()) {
      return res.status(400).json({ error: 'Please enter a message for Gemini.' });
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    let closed = false;
    res.on('close', () => {
      if (!res.writableEnded) {
        closed = true;
      }
    });

    const emit = (eventName, payload) => {
      if (closed) return;
      res.write(`event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`);
    };

    try {
      emit('status', {
        message: process.env.GEMINI_API_KEY
          ? enableWebResearch
            ? 'Asking Google Gemini + Search Grounding...'
            : 'Thinking with Google Gemini...'
          : enableWebResearch
          ? 'Searching verified academic & web sources...'
          : 'Analyzing your question...',
      });

      const result = await runGeminiChat({
        query,
        history,
        enableWebResearch,
        llmConfig: { model },
      });

      if (closed) return;

      const chunks = String(result.reply || '').match(/\S+\s*/g) || [String(result.reply || '')];
      const stepSize = chunks.length > 140 ? 4 : chunks.length > 60 ? 2 : 1;
      for (let i = 0; i < chunks.length; i += stepSize) {
        if (closed) return;
        emit('token', { delta: chunks.slice(i, i + stepSize).join('') });
        await new Promise((r) => setTimeout(r, 12));
      }

      if (closed) return;
      if (saveToHistory !== false) {
        persistGeminiChatTurn({ sessionId, query, result });
      }

      emit('done', { ...result, sessionId });
      res.end();
    } catch (err) {
      if (!closed) {
        emit('error', { error: err.message || 'Gemini chat stream failed.' });
        res.end();
      }
    }
  });

  // Verify server-side AI Worker engines (Auto Hybrid, Google Gemini, ChatGPT OpenAI, Autonomous Worker)
  app.post('/api/test-llm', async (req, res) => {
    const { provider = 'auto', model } = req.body || {};

    if (provider === 'autonomous') {
      return res.json({
        ok: true,
        engine: 'Autonomous Web + Academic + NLP Worker',
        message: 'Ready (No API key required — OpenAlex, Crossref, PubMed, DuckDuckGo & Spec KB active)',
      });
    }

    const testGemini = async () => {
      const serverKey = process.env.GEMINI_API_KEY;
      if (!serverKey) {
        return {
          status: 400,
          body: { ok: false, message: 'GEMINI_API_KEY is not configured in server environment variables.' },
        };
      }
      const result = await callGeminiAPI({
        apiKey: serverKey,
        model: model || undefined,
        text: 'Reply with the single word OK.',
        temperature: 0,
      });
      if (result?.text) {
        return { status: 200, body: { ok: true, engine: result.engine, message: `Connected (${result.engine})` } };
      }
      return { status: 400, body: { ok: false, message: result?.error || 'Gemini API verification failed.' } };
    };

    const testOpenAI = async () => {
      const serverKey = process.env.OPENAI_API_KEY;
      if (!serverKey) {
        return {
          status: 400,
          body: { ok: false, message: 'OPENAI_API_KEY is not configured in server environment variables.' },
        };
      }
      const resolvedModel = model || 'gpt-4o-mini';
      try {
        const r = await fetch('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${serverKey}` },
          body: JSON.stringify({
            model: resolvedModel,
            max_tokens: 5,
            messages: [{ role: 'user', content: 'Say OK' }],
          }),
          signal: AbortSignal.timeout(10000),
        });
        if (r.ok) {
          return {
            status: 200,
            body: { ok: true, engine: `ChatGPT (${resolvedModel})`, message: `Connected (ChatGPT · ${resolvedModel})` },
          };
        }
        let msg = `OpenAI HTTP ${r.status}`;
        try {
          const errJson = await r.json();
          if (errJson?.error?.message) msg = errJson.error.message;
        } catch {}
        return { status: 400, body: { ok: false, message: msg } };
      } catch (err) {
        return { status: 400, body: { ok: false, message: err?.message || 'OpenAI connection failed.' } };
      }
    };

    if (provider === 'gemini') {
      const out = await testGemini();
      return res.status(out.status).json(out.body);
    }

    if (provider === 'openai' || provider === 'chatgpt') {
      const out = await testOpenAI();
      return res.status(out.status).json(out.body);
    }

    if (provider === 'auto') {
      if (process.env.GEMINI_API_KEY) {
        const out = await testGemini();
        if (out.status === 200) return res.status(200).json(out.body);
      }
      if (process.env.OPENAI_API_KEY) {
        const out = await testOpenAI();
        if (out.status === 200) return res.status(200).json(out.body);
      }
      return res.json({
        ok: true,
        engine: 'Auto Hybrid -> Autonomous Worker',
        message: 'Ready via Autonomous Web + Academic Worker (set GEMINI_API_KEY or OPENAI_API_KEY on server to enable Cloud LLM boost)',
      });
    }

    const base = process.env.OLLAMA_URL || 'http://127.0.0.1:11434';
    try {
      const r = await fetch(`${base}/api/tags`, { signal: AbortSignal.timeout(1500) });
      if (r.ok) {
        const j = await r.json();
        const names = (j?.models || []).map((m) => m.name);
        return res.json({
          ok: names.length > 0,
          message: names.length > 0 ? `Ollama ready (${names.join(', ')})` : 'Ollama running, no models pulled yet.',
        });
      }
      return res.status(400).json({ ok: false, message: `Ollama HTTP ${r.status}` });
    } catch {
      return res.status(400).json({ ok: false, message: 'Local Ollama not detected on ' + base });
    }
  });

  // Live Input Intelligence Preview (detects sector & budget in real time as user types)
  app.post('/api/preview', (req, res) => {
    const { description = '', alternatives = [], preferences = '' } = req.body || {};
    const inputStage = processInput({ description, alternatives, preferences });
    const intent = recognizeIntent(inputStage);
    res.json({
      domain: intent.domain,
      domainLabel: intent.domainLabel,
      intentLabel: intent.intentLabel,
      budget: inputStage.entities.budget,
      constraints: inputStage.entities.constraints,
    });
  });

  // Smart Clarifying Questions + Query-Specific Criteria Review endpoint
  app.post('/api/clarify', async (req, res) => {
    try {
      const {
        description = '',
        alternatives = [],
        preferences = '',
        customCriteria = null,
        useLlmRefine = true,
        preferredProvider = 'auto',
        model = null,
      } = req.body || {};
      const inputStage = processInput({ description, alternatives, preferences });
      if (inputStage.entities.alternatives.length < 2) {
        return res.status(400).json({
          error: 'Please enter at least two alternatives or options to compare.',
        });
      }
      const nlpStage = processNLP(inputStage, customCriteria);
      const intentAnalysis = analyzeIntent({
        inputStage,
        nlpIntent: nlpStage.intent,
      });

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
            });
      const validated = validateCriteria({ criteria: relevanceResult.selectedCriteria });
      const constraintProfile = buildConstraintProfile({
        intentAnalysis,
        criteria: validated.validCriteria,
        statedAssumptions: nlpStage.statedAssumptions || [],
      });

      const clarifyMeta = generateClarifyingQuestions({
        alternatives: inputStage.entities.alternatives,
        domain: nlpStage.intent.domain,
        subDomain: nlpStage.intent.subDomain,
        domainLabel: nlpStage.intent.domainLabel,
        description: inputStage.cleanedDescription,
        preferences: inputStage.cleanedPreferences,
        budget: inputStage.entities.budget,
        constraints: inputStage.entities.constraints,
        useCasePhrases: inputStage.entities.useCasePhrases,
        criteria: validated.validCriteria,
      });

      let finalQuestions = clarifyMeta.questions;
      let isLlmTailored = clarifyMeta.isLlmTailored;
      if (useLlmRefine && !clarifyMeta.isPairSpecific) {
        const refined = await enhanceClarifyingQuestionsWithLLM({
          alternatives: inputStage.entities.alternatives,
          description: inputStage.cleanedDescription,
          preferences: inputStage.cleanedPreferences,
          domainLabel: nlpStage.intent.domainLabel,
          criteria: validated.validCriteria,
          baseQuestions: clarifyMeta.questions,
          preferredProvider,
          model,
        });
        finalQuestions = refined.questions;
        isLlmTailored = refined.isLlmTailored;
      }

      return res.json({
        domain: nlpStage.intent.domain,
        subDomain: nlpStage.intent.subDomain || null,
        domainLabel: nlpStage.intent.domainLabel,
        alternatives: inputStage.entities.alternatives,
        isPairSpecific: clarifyMeta.isPairSpecific,
        isLlmTailored,
        detectedContext: clarifyMeta.detectedContext,
        skipSuggested: intentAnalysis.contextSufficiency === 'high',
        intentAnalysis: {
          primaryObjective: intentAnalysis.primaryObjective,
          intendedUseCase: intentAnalysis.intendedUseCase,
          contextSufficiency: intentAnalysis.contextSufficiency,
          explicitInformation: intentAnalysis.explicitInformation,
          inferredInformation: intentAnalysis.inferredInformation,
          unknownInformation: intentAnalysis.unknownInformation,
        },
        criteriaPreview: {
          selected: validated.validCriteria,
          conditional: relevanceResult.conditionalCriteria,
          excluded: [
            ...relevanceResult.excludedCriteria,
            ...validated.rejectedCriteria.map((r) => ({ ...r.criterion, relevanceDecisionReason: r.reason })),
          ],
        },
        constraintSummary: constraintProfile,
        questions: finalQuestions,
      });
    } catch (err) {
      return res.status(500).json({ error: err.message || 'Failed to generate follow-up questions.' });
    }
  });

  // Primary Decision Analysis endpoint (runs full query-adaptive pipeline & saves to SQLite)
  app.post('/api/analyze', async (req, res) => {
    try {
      const {
        title,
        description,
        alternatives,
        preferences,
        clarificationAnswers,
        customCriteria,
        userHardConstraints,
        options,
        saveToHistory = true,
      } = req.body || {};

      const safeOptions = options && typeof options === 'object'
        ? {
            enableWebResearch: options.enableWebResearch,
            preferredProvider: options.preferredProvider,
            model: options.model,
          }
        : {};

      const pastDecisions = db.listFullDecisions(35);
      const analysis = await runDecisionPipeline({
        title,
        description,
        alternatives,
        preferences,
        clarificationAnswers,
        customCriteria,
        userHardConstraints,
        pastDecisions,
        options: safeOptions,
      });

      const saved = saveToHistory ? db.saveDecision(analysis) : analysis;
      res.status(200).json(saved);
    } catch (err) {
      const status = err.statusCode || 500;
      res.status(status).json({
        error: err.message || 'Failed to execute Nexora AI decision pipeline.',
      });
    }
  });

  // Learned Comparison Insights & Suitable Comparison Recommendations endpoint
  app.get('/api/learning-insights', (req, res) => {
    const domain = req.query.domain ? String(req.query.domain).trim() : null;
    const rawAlts = req.query.alternatives ? String(req.query.alternatives) : '';
    const alternatives = rawAlts
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const pastDecisions = db.listFullDecisions(35);
    const suggestions = suggestSuitableComparisons({
      pastDecisions,
      currentDomain: domain || null,
      currentAlternatives: alternatives,
    });
    res.json(suggestions);
  });

  // Live What-If Re-Weighting & Profile Re-Personalization endpoint
  app.post('/api/reweight', (req, res) => {
    try {
      const { id, analysis, weights, clarificationAnswers = null, persist = true } = req.body || {};
      if (!weights && !clarificationAnswers) {
        return res.status(400).json({ error: 'Missing criterion weights or clarificationAnswers.' });
      }

      const sourceAnalysis = id ? db.getDecisionById(id) : analysis;
      if (!sourceAnalysis) {
        return res.status(404).json({ error: 'Decision analysis not found.' });
      }

      const updated = reweightAnalysis(sourceAnalysis, weights || {}, clarificationAnswers);
      if (id && persist) {
        const persisted = db.updateDecision(id, updated);
        return res.json(persisted || updated);
      }

      return res.json(updated);
    } catch (err) {
      return res.status(500).json({ error: err.message || 'Failed to reweight decision.' });
    }
  });

  // Decision History endpoints
  app.get('/api/history', (req, res) => {
    const { search = '', domain = 'all', limit = '50' } = req.query;
    const items = db.listDecisions({ search, domain, limit });
    res.json({ items, total: db.countDecisions() });
  });

  app.get('/api/history/:id', (req, res) => {
    const record = db.getDecisionById(req.params.id);
    if (!record) {
      return res.status(404).json({ error: 'Decision record not found.' });
    }
    res.json(record);
  });

  app.patch('/api/history/:id', (req, res) => {
    const { starred, userNotes } = req.body || {};
    const updated = db.updateMeta(req.params.id, { starred, userNotes });
    if (!updated) {
      return res.status(404).json({ error: 'Decision record not found.' });
    }
    res.json(updated);
  });

  app.delete('/api/history/:id', (req, res) => {
    const deleted = db.deleteDecision(req.params.id);
    if (!deleted) {
      return res.status(404).json({ error: 'Decision record not found.' });
    }
    res.json({ deleted: true, id: req.params.id });
  });

  // Serve built frontend in production
  const distDir = path.join(ROOT_DIR, 'dist');
  if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('/{*splat}', (req, res, next) => {
      if (req.path.startsWith('/api/')) return next();
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  return { app, db };
}

async function seedInitialDecisions(db) {
  const samples = [
    {
      title: 'Postgraduate Career Choice: MCA vs MBA after B.Sc Computer Science',
      description:
        'B.Sc Computer Science graduate choosing between MCA and MBA for strong placements, career growth, and fee ROI under ₹6,00,000.',
      alternatives: ['MCA', 'MBA'],
      preferences: 'placement outcomes, long-term career opportunities, fee ROI',
      options: { enableWebResearch: false },
    },
    {
      title: 'Indian Family Car Decision: Tata Nexon EV vs MG Windsor EV vs Hyundai Creta',
      description:
        'Choosing an SUV/EV in India under 18 lakh for daily city office commute and weekend highway trips with strong safety, low running cost, and high ground clearance.',
      alternatives: ['Tata Nexon EV', 'MG Windsor EV', 'Hyundai Creta'],
      preferences: 'Safety rating, running cost efficiency, and Pan-India reliability',
      options: { enableWebResearch: false },
    },
  ];

  for (const sample of samples) {
    const result = await runDecisionPipeline(sample);
    db.saveDecision(result);
  }
}

// Start server when run directly
const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isDirectRun) {
  const PORT = Number(process.env.PORT) || 3001;
  createServer()
    .then(({ app }) => {
      app.listen(PORT, () => {
        console.log(`Nexora AI server running at http://localhost:${PORT}`);
      });
    })
    .catch((err) => {
      console.error('Failed to start Nexora AI server:', err);
      process.exit(1);
    });
}

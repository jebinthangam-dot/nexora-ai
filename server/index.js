import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { DecisionDatabase } from './db/database.js';
import { runDecisionPipeline, reweightAnalysis } from './engine/pipeline.js';
import { DOMAIN_PROFILES, recognizeIntent } from './engine/nlpProcessor.js';
import { processInput } from './engine/inputProcessor.js';
import { generateClarifyingQuestions } from './engine/clarificationEngine.js';
import { WorkerManager } from './engine/workerManager.js';
import { runAiSearchChat } from './engine/searchChatEngine.js';
import { callGeminiAPI } from './engine/geminiClient.js';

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
      version: '1.1.0',
      historyCount: db.countDecisions(),
      serverLlmConfigured: Boolean(process.env.OPENAI_API_KEY || process.env.GEMINI_API_KEY),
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
    const payload = req.body || {};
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

  // AI Search & Conversational Assistant (Gemini / ChatGPT style)
  app.post('/api/chat', async (req, res) => {
    try {
      const {
        query,
        history = [],
        activeAnalysis = null,
        enableWebResearch = true,
        llmConfig = null,
      } = req.body || {};

      const resolvedLlm = llmConfig || {
        provider: process.env.OPENAI_API_KEY ? 'openai' : process.env.GEMINI_API_KEY ? 'gemini' : null,
        apiKey: process.env.OPENAI_API_KEY || process.env.GEMINI_API_KEY || null,
        ollamaUrl: process.env.OLLAMA_URL || null,
      };

      const result = await runAiSearchChat({
        query,
        history,
        activeAnalysis,
        enableWebResearch,
        llmConfig: resolvedLlm,
      });

      res.json(result);
    } catch (err) {
      res.status(err.statusCode || 500).json({
        error: err.message || 'AI Search failed.',
      });
    }
  });

  // Verify Gemini / OpenAI / Ollama connection directly from Settings modal
  app.post('/api/test-llm', async (req, res) => {
    const { provider, apiKey, model, ollamaUrl } = req.body || {};
    if (provider === 'gemini') {
      if (!apiKey?.trim()) {
        return res.status(400).json({ ok: false, message: 'Please enter a Gemini API key first.' });
      }
      const result = await callGeminiAPI({
        apiKey: apiKey.trim(),
        model: model || undefined,
        text: 'Reply with the single word OK.',
        temperature: 0,
      });
      if (result?.text) {
        return res.json({ ok: true, engine: result.engine, message: `Connected (${result.engine})` });
      }
      return res.status(400).json({ ok: false, message: result?.error || 'Gemini API key verification failed.' });
    }

    if (provider === 'openai') {
      if (!apiKey?.trim()) {
        return res.status(400).json({ ok: false, message: 'Please enter an OpenAI API key first.' });
      }
      try {
        const r = await fetch('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey.trim()}` },
          body: JSON.stringify({
            model: model || 'gpt-4o-mini',
            max_tokens: 5,
            messages: [{ role: 'user', content: 'Say OK' }],
          }),
          signal: AbortSignal.timeout(10000),
        });
        if (r.ok) return res.json({ ok: true, engine: 'OpenAI GPT', message: 'Connected (OpenAI GPT)' });
        return res.status(400).json({ ok: false, message: `OpenAI HTTP ${r.status}` });
      } catch (err) {
        return res.status(400).json({ ok: false, message: err?.message || 'OpenAI connection failed.' });
      }
    }

    const base = ollamaUrl || process.env.OLLAMA_URL || 'http://127.0.0.1:11434';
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

  // Smart Clarifying Questions endpoint (asks context/background questions before final decision)
  app.post('/api/clarify', (req, res) => {
    try {
      const { description = '', alternatives = [], preferences = '' } = req.body || {};
      const inputStage = processInput({ description, alternatives, preferences });
      if (inputStage.entities.alternatives.length < 2) {
        return res.status(400).json({
          error: 'Please enter at least two alternatives or options to compare.',
        });
      }
      const intent = recognizeIntent(inputStage);
      const { isPairSpecific, questions } = generateClarifyingQuestions({
        alternatives: inputStage.entities.alternatives,
        domain: intent.domain,
      });
      return res.json({
        domain: intent.domain,
        domainLabel: intent.domainLabel,
        alternatives: inputStage.entities.alternatives,
        isPairSpecific,
        questions,
      });
    } catch (err) {
      return res.status(500).json({ error: err.message || 'Failed to generate follow-up questions.' });
    }
  });

  // Primary Decision Analysis endpoint (runs full 6-stage pipeline & saves to SQLite)
  app.post('/api/analyze', async (req, res) => {
    try {
      const {
        title,
        description,
        alternatives,
        preferences,
        clarificationAnswers,
        customCriteria,
        options,
        saveToHistory = true,
      } = req.body || {};

      const analysis = await runDecisionPipeline({
        title,
        description,
        alternatives,
        preferences,
        clarificationAnswers,
        customCriteria,
        options,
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
      title: 'Indian Flagship Comparison: OnePlus 13 vs iPhone 16 Pro vs Galaxy S25 Ultra',
      description:
        'Looking for a 5G flagship smartphone in India under ₹1,25,000 with great camera quality, strong battery backup, fast charging, and reliable Pan-India service.',
      alternatives: ['OnePlus 13', 'iPhone 16 Pro', 'Samsung Galaxy S25 Ultra'],
      preferences: 'Prioritize value for money, battery endurance, camera quality, and 5G support',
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

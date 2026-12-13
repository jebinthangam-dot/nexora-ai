/**
 * Async AI Worker Job Manager
 * Manages background decision-analysis jobs, streams live stage & worker logs via EventEmitter/SSE,
 * and persists completed analyses to the SQLite DecisionDatabase.
 */

import { EventEmitter } from 'node:events';
import crypto from 'node:crypto';
import { runDecisionPipeline } from './pipeline.js';

export class WorkerManager extends EventEmitter {
  constructor(db) {
    super();
    this.db = db;
    this.jobs = new Map();
    this.maxJobsInMemory = 50;
  }

  enqueueJob(payload) {
    const jobId = crypto.randomUUID();
    const job = {
      jobId,
      status: 'queued',
      stage: 'queued',
      stageIndex: 0,
      totalStages: 6,
      logs: [`[${new Date().toLocaleTimeString()}] Job ${jobId.slice(0, 8)} queued for AI Worker`],
      result: null,
      error: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    this.jobs.set(jobId, job);
    this.pruneOldJobs();

    // Start async worker execution on next microtask so caller gets jobId immediately
    queueMicrotask(() => this.executeJob(jobId, payload));
    return this.serializeJob(job);
  }

  async executeJob(jobId, payload) {
    const job = this.jobs.get(jobId);
    if (!job) return;

    const pushLog = (message) => {
      const line = `[${new Date().toLocaleTimeString()}] ${message}`;
      job.logs.push(line);
      job.updatedAt = new Date().toISOString();
      this.emit(`job:${jobId}`, { type: 'log', line, job: this.serializeJob(job) });
    };

    const setStage = (stage, stageIndex, message) => {
      job.status = 'running';
      job.stage = stage;
      job.stageIndex = stageIndex;
      if (message) pushLog(message);
      else this.emit(`job:${jobId}`, { type: 'stage', job: this.serializeJob(job) });
    };

    try {
      const pastDecisions = this.db ? this.db.listFullDecisions(35) : [];
      const analysis = await runDecisionPipeline({
        ...payload,
        pastDecisions,
        onProgress: ({ stage, stageIndex, message }) => setStage(stage, stageIndex, message),
        onLog: pushLog,
      });

      const saved =
        payload.saveToHistory !== false && this.db
          ? this.db.saveDecision(analysis)
          : analysis;

      job.status = 'completed';
      job.stage = 'completed';
      job.stageIndex = 6;
      job.result = saved;
      job.updatedAt = new Date().toISOString();
      pushLog(`AI Worker completed analysis: Recommended "${saved.recommendation.recommendedOption}" (${saved.recommendation.recommendedScore}/100)`);
      this.emit(`job:${jobId}`, { type: 'completed', job: this.serializeJob(job) });
    } catch (err) {
      job.status = 'failed';
      job.stage = 'failed';
      job.error = err.message || 'AI Worker execution failed';
      job.updatedAt = new Date().toISOString();
      pushLog(`Worker error: ${job.error}`);
      this.emit(`job:${jobId}`, { type: 'failed', job: this.serializeJob(job) });
    }
  }

  getJob(jobId) {
    const job = this.jobs.get(jobId);
    return job ? this.serializeJob(job) : null;
  }

  listJobs() {
    return [...this.jobs.values()]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 15)
      .map((j) => this.serializeJob(j, false));
  }

  serializeJob(job, includeResult = true) {
    return {
      jobId: job.jobId,
      status: job.status,
      stage: job.stage,
      stageIndex: job.stageIndex,
      totalStages: job.totalStages,
      logs: job.logs,
      result: includeResult ? job.result : null,
      error: job.error,
      createdAt: job.createdAt,
      updatedAt: job.updatedAt,
    };
  }

  pruneOldJobs() {
    if (this.jobs.size <= this.maxJobsInMemory) return;
    const oldestKey = this.jobs.keys().next().value;
    if (oldestKey) this.jobs.delete(oldestKey);
  }
}

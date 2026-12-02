/**
 * Stage 8: Decision History & SQLite Database Module (matches Nexora AI Block Diagram)
 * Uses Node.js built-in node:sqlite (DatabaseSync) for zero-dependency persistent storage.
 */

import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export class DecisionDatabase {
  constructor(dbPath) {
    const dir = path.dirname(dbPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    this.db = new DatabaseSync(dbPath);
    this.initSchema();
  }

  initSchema() {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS decisions (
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
        starred INTEGER NOT NULL DEFAULT 0,
        user_notes TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_decisions_created_at ON decisions(created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_decisions_domain ON decisions(domain);
    `);

    // Safe migration for existing SQLite files
    const cols = this.db.prepare('PRAGMA table_info(decisions)').all().map((c) => c.name);
    if (!cols.includes('starred')) {
      this.db.exec('ALTER TABLE decisions ADD COLUMN starred INTEGER NOT NULL DEFAULT 0;');
    }
    if (!cols.includes('user_notes')) {
      this.db.exec("ALTER TABLE decisions ADD COLUMN user_notes TEXT NOT NULL DEFAULT '';");
    }
  }

  saveDecision(analysis) {
    const id = analysis.id || crypto.randomUUID();
    const now = new Date().toISOString();
    const record = { ...analysis, id, createdAt: analysis.createdAt || now, updatedAt: now };

    const stmt = this.db.prepare(`
      INSERT INTO decisions (
        id, title, domain, domain_label, description, preferences,
        alternatives_json, recommended_option, recommended_score,
        confidence_percent, full_result_json, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    stmt.run(
      id,
      record.title,
      record.domain,
      record.domainLabel,
      record.description || '',
      record.preferences || '',
      JSON.stringify(record.alternatives.map((a) => a.name)),
      record.recommendation.recommendedOption,
      record.recommendation.recommendedScore,
      record.recommendation.confidencePercent,
      JSON.stringify(record),
      record.createdAt,
      record.updatedAt
    );

    return record;
  }

  updateDecision(id, updatedAnalysis) {
    const now = new Date().toISOString();
    const record = { ...updatedAnalysis, id, updatedAt: now };

    const stmt = this.db.prepare(`
      UPDATE decisions
      SET recommended_option = ?,
          recommended_score = ?,
          confidence_percent = ?,
          full_result_json = ?,
          updated_at = ?
      WHERE id = ?
    `);

    const info = stmt.run(
      record.recommendation.recommendedOption,
      record.recommendation.recommendedScore,
      record.recommendation.confidencePercent,
      JSON.stringify(record),
      now,
      id
    );

    return info.changes > 0 ? record : null;
  }

  listDecisions({ search = '', domain = '', limit = 50 } = {}) {
    const conditions = [];
    const params = [];

    if (search.trim()) {
      conditions.push('(title LIKE ? OR description LIKE ? OR recommended_option LIKE ?)');
      const pattern = `%${search.trim()}%`;
      params.push(pattern, pattern, pattern);
    }

    if (domain.trim() && domain !== 'all') {
      conditions.push('domain = ?');
      params.push(domain.trim());
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const sql = `
      SELECT id, title, domain, domain_label, description, preferences,
             alternatives_json, recommended_option, recommended_score,
             confidence_percent, starred, user_notes, created_at, updated_at
      FROM decisions
      ${where}
      ORDER BY starred DESC, created_at DESC
      LIMIT ?
    `;

    params.push(Math.min(100, Math.max(1, Number(limit) || 50)));
    const rows = this.db.prepare(sql).all(...params);

    return rows.map((row) => ({
      id: row.id,
      title: row.title,
      domain: row.domain,
      domainLabel: row.domain_label,
      description: row.description,
      preferences: row.preferences,
      alternatives: JSON.parse(row.alternatives_json),
      recommendedOption: row.recommended_option,
      recommendedScore: row.recommended_score,
      confidencePercent: row.confidence_percent,
      starred: Boolean(row.starred),
      userNotes: row.user_notes || '',
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }));
  }

  getDecisionById(id) {
    const row = this.db
      .prepare('SELECT full_result_json, starred, user_notes FROM decisions WHERE id = ?')
      .get(id);
    if (!row) return null;
    const parsed = JSON.parse(row.full_result_json);
    return {
      ...parsed,
      starred: Boolean(row.starred),
      userNotes: row.user_notes || '',
    };
  }

  updateMeta(id, { starred, userNotes }) {
    const existing = this.getDecisionById(id);
    if (!existing) return null;
    const nextStarred = starred !== undefined ? (starred ? 1 : 0) : existing.starred ? 1 : 0;
    const nextNotes = userNotes !== undefined ? String(userNotes) : existing.userNotes || '';
    const now = new Date().toISOString();

    this.db
      .prepare('UPDATE decisions SET starred = ?, user_notes = ?, updated_at = ? WHERE id = ?')
      .run(nextStarred, nextNotes, now, id);

    return this.getDecisionById(id);
  }

  deleteDecision(id) {
    const info = this.db.prepare('DELETE FROM decisions WHERE id = ?').run(id);
    return info.changes > 0;
  }

  countDecisions() {
    const row = this.db.prepare('SELECT COUNT(*) AS cnt FROM decisions').get();
    return row?.cnt || 0;
  }

  close() {
    this.db.close();
  }
}

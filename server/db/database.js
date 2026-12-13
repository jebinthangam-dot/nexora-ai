/**
 * Stage 8: Decision History & Chat Persistence SQLite Database Module
 * Uses Node.js built-in node:sqlite (DatabaseSync) with safe, versioned migrations.
 * Never deletes existing tables or user data.
 */

import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const MIGRATIONS = [
  {
    version: 1,
    name: 'init_decisions_table',
    up: (db) => {
      db.exec(`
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

      const cols = db.prepare('PRAGMA table_info(decisions)').all().map((c) => c.name);
      if (!cols.includes('starred')) {
        db.exec('ALTER TABLE decisions ADD COLUMN starred INTEGER NOT NULL DEFAULT 0;');
      }
      if (!cols.includes('user_notes')) {
        db.exec("ALTER TABLE decisions ADD COLUMN user_notes TEXT NOT NULL DEFAULT '';");
      }
    },
  },
  {
    version: 2,
    name: 'add_chat_sessions_and_messages',
    up: (db) => {
      db.exec(`
        CREATE TABLE IF NOT EXISTS chat_sessions (
          id TEXT PRIMARY KEY,
          title TEXT NOT NULL DEFAULT 'Nexora AI Search',
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS chat_messages (
          id TEXT PRIMARY KEY,
          session_id TEXT NOT NULL,
          role TEXT NOT NULL,
          content TEXT NOT NULL,
          engine TEXT NOT NULL DEFAULT '',
          sources_json TEXT NOT NULL DEFAULT '[]',
          meta_json TEXT NOT NULL DEFAULT '{}',
          created_at TEXT NOT NULL,
          FOREIGN KEY (session_id) REFERENCES chat_sessions(id) ON DELETE CASCADE
        );
        CREATE INDEX IF NOT EXISTS idx_chat_messages_session ON chat_messages(session_id, created_at ASC);
      `);
    },
  },
];

export class DecisionDatabase {
  constructor(dbPath) {
    const dir = path.dirname(dbPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    this.db = new DatabaseSync(dbPath);
    this.db.exec('PRAGMA foreign_keys = ON;');
    this.runMigrations();
  }

  runMigrations() {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version INTEGER PRIMARY KEY,
        name TEXT NOT NULL,
        applied_at TEXT NOT NULL
      );
    `);

    const appliedRows = this.db.prepare('SELECT version FROM schema_migrations').all();
    const applied = new Set(appliedRows.map((r) => Number(r.version)));

    for (const migration of MIGRATIONS) {
      if (applied.has(migration.version)) continue;
      this.db.exec('BEGIN');
      try {
        migration.up(this.db);
        this.db
          .prepare('INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)')
          .run(migration.version, migration.name, new Date().toISOString());
        this.db.exec(`PRAGMA user_version = ${Number(migration.version)};`);
        this.db.exec('COMMIT');
      } catch (err) {
        this.db.exec('ROLLBACK');
        throw err;
      }
    }
  }

  getSchemaVersion() {
    const row = this.db.prepare('SELECT MAX(version) AS v FROM schema_migrations').get();
    return row?.v || 0;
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

  /**
   * Returns recent full decision objects (prioritizing starred & recent records) for preference learning.
   */
  listFullDecisions(limit = 35) {
    const safeLimit = Math.min(80, Math.max(1, Number(limit) || 35));
    const rows = this.db
      .prepare(
        `SELECT full_result_json, starred, user_notes, created_at
         FROM decisions
         ORDER BY starred DESC, updated_at DESC, created_at DESC
         LIMIT ?`
      )
      .all(safeLimit);

    const out = [];
    for (const row of rows) {
      try {
        const parsed = JSON.parse(row.full_result_json);
        if (parsed && Array.isArray(parsed.alternatives)) {
          out.push({
            ...parsed,
            starred: Boolean(row.starred),
            userNotes: row.user_notes || '',
          });
        }
      } catch {
        // Ignore malformed legacy rows cleanly
      }
    }
    return out;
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

  // ==================== CHAT PERSISTENCE ====================

  ensureChatSession(sessionId = 'default', title = 'New Chat') {
    const cleanId = String(sessionId || 'default').trim() || 'default';
    const existing = this.db.prepare('SELECT * FROM chat_sessions WHERE id = ?').get(cleanId);
    if (existing) return existing;

    const now = new Date().toISOString();
    this.db
      .prepare('INSERT INTO chat_sessions (id, title, created_at, updated_at) VALUES (?, ?, ?, ?)')
      .run(cleanId, title, now, now);
    return { id: cleanId, title, created_at: now, updated_at: now };
  }

  listChatSessions(limit = 30) {
    const rows = this.db
      .prepare(
        `SELECT s.id, s.title, s.created_at, s.updated_at,
                (SELECT COUNT(*) FROM chat_messages m WHERE m.session_id = s.id) AS message_count
         FROM chat_sessions s
         WHERE EXISTS (SELECT 1 FROM chat_messages m WHERE m.session_id = s.id)
         ORDER BY s.updated_at DESC
         LIMIT ?`
      )
      .all(Math.min(100, Math.max(1, Number(limit) || 30)));

    return rows.map((r) => ({
      id: r.id,
      title: r.title,
      messageCount: r.message_count,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    }));
  }

  deleteChatSession(sessionId) {
    const cleanId = String(sessionId || '').trim();
    if (!cleanId) return false;
    const info = this.db.prepare('DELETE FROM chat_sessions WHERE id = ?').run(cleanId);
    return info.changes > 0;
  }

  saveChatMessage({ sessionId = 'default', role, content, engine = '', sources = [], meta = {} }) {
    const session = this.ensureChatSession(sessionId);
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const cleanRole = role === 'assistant' ? 'assistant' : 'user';
    const cleanContent = String(content || '');

    this.db
      .prepare(
        `INSERT INTO chat_messages (id, session_id, role, content, engine, sources_json, meta_json, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        id,
        session.id,
        cleanRole,
        cleanContent,
        String(engine || ''),
        JSON.stringify(Array.isArray(sources) ? sources : []),
        JSON.stringify(meta && typeof meta === 'object' ? meta : {}),
        now
      );

    // Auto-title session from the first user prompt (ChatGPT style)
    if (cleanRole === 'user' && (session.title === 'New Chat' || session.title === 'Nexora AI Search')) {
      const autoTitle = cleanContent.replace(/\s+/g, ' ').trim().slice(0, 52) || 'New Chat';
      this.db
        .prepare('UPDATE chat_sessions SET title = ?, updated_at = ? WHERE id = ?')
        .run(autoTitle, now, session.id);
    } else {
      this.db.prepare('UPDATE chat_sessions SET updated_at = ? WHERE id = ?').run(now, session.id);
    }

    return {
      id,
      sessionId: session.id,
      role: cleanRole,
      content: cleanContent,
      engine: String(engine || ''),
      sources: Array.isArray(sources) ? sources : [],
      meta: meta && typeof meta === 'object' ? meta : {},
      createdAt: now,
    };
  }

  listChatMessages(sessionId = 'default', limit = 60) {
    const cleanId = String(sessionId || 'default').trim() || 'default';
    this.ensureChatSession(cleanId);
    const rows = this.db
      .prepare(
        `SELECT id, session_id, role, content, engine, sources_json, meta_json, created_at
         FROM chat_messages
         WHERE session_id = ?
         ORDER BY created_at ASC
         LIMIT ?`
      )
      .all(cleanId, Math.min(200, Math.max(1, Number(limit) || 60)));

    return rows.map((r) => ({
      id: r.id,
      sessionId: r.session_id,
      role: r.role,
      content: r.content,
      engine: r.engine,
      sources: JSON.parse(r.sources_json || '[]'),
      meta: JSON.parse(r.meta_json || '{}'),
      createdAt: r.created_at,
    }));
  }

  clearChatSession(sessionId = 'default') {
    const cleanId = String(sessionId || 'default').trim() || 'default';
    const info = this.db.prepare('DELETE FROM chat_messages WHERE session_id = ?').run(cleanId);
    return info.changes;
  }

  close() {
    this.db.close();
  }
}

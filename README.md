# NEXORA AI — Intelligent Evidence-Based Decision Support & Multi-Criteria Recommendation Platform

**Nexora AI** is a full-stack, dark-themed, responsive decision-support and multi-criteria comparative recommendation system built with **React 19 + Vite 6 + Tailwind CSS v4**, **Node.js v24 (ESM) + Express v5**, and **SQLite (`node:sqlite`)**.

Instead of only reporting a raw numeric winner, Nexora AI classifies the exact domain and sub-domain of a comparison, derives query-specific evaluation criteria weighted to 100%, gathers verified academic/web/knowledge-base evidence, explains *why* each option fits the user in daily real-world situations, and persists both comparison decisions and AI Search conversations in SQLite.

---

## 1. End-to-End System Pipeline

```text
[User Query + 2–5 Options & Live Preview]
   └─▶ [Step 2: Query- & Option-Specific Personalize Questions (/api/clarify)]
         └─▶ [Stage 2: Input Processing — Text Cleaning, Budget/Use-Case/Constraint Extraction]
               └─▶ [Stage 3: NLP Domain, Sub-Domain & Dynamic Criteria Weighting (100%)]
                     └─▶ [Stage 4a: Hybrid AI Worker — Knowledge Base + OpenAlex/Crossref/PubMed/Web + Server LLM]
                           └─▶ [Stage 4b: Option-Level Real-World Guidance, Pros, Cons, Limitations & Suitability]
                                 └─▶ [Stage 5: Deterministic Weighted Scoring + Personalize Profile Fit]
                                       └─▶ [Stage 6: Final Decision Report & Situational Awards]
                                             └─▶ [Dashboard Tabs (Personalize & Weights | Guidance & Matrix | Evidence) + SQLite]
```

---

## 2. Technology Stack

| Layer | Technologies | Role & Rationale |
| :--- | :--- | :--- |
| **Frontend UI** | React 19, Vite 6, Tailwind CSS v4 | Responsive dark-slate UI (`#070b14` / `#0f172a`) with desktop/tablet/mobile layouts, navigation drawer, and custom clear-on-focus `SmartInput` / `SmartTextarea` controls. |
| **Visualizations & Icons** | Custom SVG Charts, Lucide React | Zero-bloat `ScoreRing`, `RadarComparisonChart`, `WeightedContributionChart`, and `CriterionBarChart` scaling cleanly on mobile through desktop. |
| **Backend API** | Node.js v24 (ESM), Express v5 | Unified REST + SSE server (`server/index.js`) serving both API endpoints and production `dist/` static assets on port `3001` (`PORT`). |
| **Database** | SQLite (`node:sqlite`) | Built-in serverless database (`data/nexora.sqlite`) with safe versioned migrations (`schema_migrations`, `decisions`, `chat_sessions`, `chat_messages`). |
| **AI, NLP & Research** | Custom NLP + Hybrid Worker + Academic/Web APIs + Optional Server LLMs | Deterministic weight math and scoring combined with `OpenAlex`, `Crossref`, `PubMed`, `DuckDuckGo IA`, `StackExchange/HN`, `Wikidata/Wikipedia`, local Ollama, and optional `GEMINI_API_KEY` / `OPENAI_API_KEY`. |
| **Testing** | Node.js Test Runner (`node --test`) | 16 unit and integration tests covering NLP, scoring, Express routes, SQLite migrations, citations, security, and Personalize reweighting. |

---

## 3. Core Capabilities & Recent Upgrades

### A. Responsive Dark UI & Input Behavior
- **Clearly Separated Sections**: Top navigation (desktop bar + mobile menu drawer), Intelligent Search panel, Multi-Criteria Comparison form, targeted Personalize step, and Final Decision Report dashboard.
- **Zero-Overflow Mobile/Tablet/Desktop Support**: Verified across `375px`, `768px`, and `1440px` viewports with touch-friendly controls (`min-h-[38px]`–`46px`) and horizontal scroll wrappers for matrices.
- **Clear-on-Focus Placeholders (`src/components/SmartInputs.jsx`)**: Every text input and textarea hides placeholder text immediately on focus/click and restores it when left empty and blurred.

### B. Query- & Comparison-Specific Personalize Tab
- **Pre-Analysis (`ClarificationStep.jsx` & `POST /api/clarify`)**: Reads `alternatives`, `description`, `preferences`, detected budget, constraints, and `useCasePhrases`; suppresses already-answered budget/workload questions; displays `Understood from query` badges; names the actual compared options; and tags each question with `Tunes: <criteria>`. Optional server-side LLM enrichment (`enhanceClarifyingQuestionsWithLLM`) activates automatically when a server LLM key is configured.
- **Post-Analysis Tab (`ComparisonDashboard.jsx`)**: Report tabs (`All Sections`, `Personalize & Weights`, `Guidance & Matrix`, `Metrics & Evidence`) provide a dedicated **Personalize & Weights** workspace that recalculates criterion weights (non-compounding from `baseCriteria`), profile fit deltas, awards, charts, and explanations immediately.

### C. Granular Category, Sub-Domain & Dynamic Criteria
- **Broad Domains (`DOMAIN_PROFILES`)**: Smartphones, Laptops, Cars (`vehicle`), Transportation & Two-Wheelers, Education & Degrees, Career & Job Decisions, Healthcare & Medical Options, Insurance Policies, Financial Products & Investing, Cloud & Software Platforms, Audio & Headphones, AI Tools & Productivity Software.
- **Sub-Domain & Topic Profiles**: `database` (ACID, Querying, Write Scaling, Schema Flexibility), `framework`, `ecommerce_platform`, `credit_card`, `coffee_brewing`, `travel_destination`, `peripherals_setup`, and `diet_fitness`.
- **Dynamic General Criteria (`buildDynamicGeneralCriteria`)**: Custom unlisted queries derive metrics directly from user goals, avoidance constraints, and budgets rather than falling back to generic labels, with per-criterion `whyItMatters`, `weightReason`, and `statedAssumptions` summing cleanly to `100%`.

### D. Evidence Verification & Honest Non-Fabrication
- **Academic & Reference Retrieval (`server/engine/webSearch.js`)**: Queries `OpenAlex`, `Crossref`, `PubMed` (health queries), `DuckDuckGo IA`, `StackOverflow`/`SuperUser`, `HackerNews`, and `Wikidata/Wikipedia` with bounded retries and a 5-minute TTL cache.
- **Citation Provenance**: Tracks `title`, `authors`, `year`, `doi`/`pmid`, original `url`, claim support, and an `Older Source (6+ yrs)` flag (`isOutdated`).
- **Strict Non-Fabrication**: Unknown prices report `'Unavailable (verify official listing)'` instead of estimated guesses; `evidenceStatus` distinguishes `verified_kb`, `live_evidence`, `llm_synthesized`, and `estimated_heuristic`.

### E. Situational Awards & Real-World Decision Guidance
- **Option-Level Guidance**: Daily-use scenario analysis, advantages, disadvantages, real-world benefits, limitations, suitability, long-term value, and when each option is the better choice.
- **Final Report Awards**: Highlights `Best Overall Option`, `Best Budget / Value Option`, `Best Performance Option`, and `Best for Your Priorities`.

---

## 4. API Endpoints & SQLite Database Schema

### REST & SSE Endpoints (`server/index.js`)
| Endpoint | Purpose |
| :--- | :--- |
| `GET /api/health` | Service status, `schemaVersion`, `historyCount`, Ollama detection, and boolean `configuredProviders` (`gemini`, `openai`, `ollama`) without exposing keys. |
| `GET /api/domains` | Lists supported categories and baseline criteria templates. |
| `POST /api/preview` | Real-time category, sub-domain, intent, budget, and constraint detection while typing. |
| `POST /api/clarify` | Generates query- and option-specific follow-up questions with `detectedContext` and metric mappings. |
| `POST /api/jobs` & `GET /api/jobs/:id/stream` | Async Hybrid AI Worker queue and live Server-Sent Events progress/log streaming. |
| `POST /api/analyze` | Executes the full 6-stage deterministic + research pipeline and saves results to SQLite. |
| `POST /api/reweight` | Instant live recalculation for weight sliders or updated Personalize profile answers (with optional DB persistence). |
| `POST /api/chat` | Conversational AI Search with structured answers, research citations, source limitations, and SQLite chat persistence. |
| `GET /api/chats` & `DELETE /api/chats` | Retrieves or clears persistent AI Search messages by `sessionId`. |
| `POST /api/test-llm` | Verifies server-configured Gemini (`GEMINI_API_KEY`), OpenAI (`OPENAI_API_KEY`), or local Ollama (`OLLAMA_URL`) connectivity. |
| `GET/PATCH/DELETE /api/history` | Searchable, filterable decision archive supporting bookmarks (`starred`) and notes (`userNotes`). |

### SQLite Schema (`server/db/database.js` — Schema v2)
- `schema_migrations`: Tracks applied versioned migrations without altering or deleting existing user rows.
- `decisions`: Stores comparison `id`, `title`, `domain`, `domain_label`, `description`, `preferences`, `alternatives_json`, `recommended_option`, `recommended_score`, `confidence_percent`, `full_result_json`, `starred`, `user_notes`, `created_at`, `updated_at`.
- `chat_sessions` & `chat_messages`: Stores persistent AI Search conversation history (`id`, `session_id`, `role`, `content`, `engine`, `sources_json`, `meta_json`, `created_at`) linked via foreign key `ON DELETE CASCADE`.

---

## 5. Project File Map

| Path | Responsibility |
| :--- | :--- |
| `server/index.js` | Express v5 server, REST + SSE API, static `dist/` hosting, initial sample seeding |
| `server/db/database.js` | `DecisionDatabase`, versioned SQLite migrations (v1 & v2), decisions & chat CRUD |
| `server/engine/inputProcessor.js` | Text cleaning, tokenization, INR/USD/Lakh budget, constraint & use-case extraction |
| `server/engine/nlpProcessor.js` | Domain, sub-domain, topic profile, and dynamic query metric extraction |
| `server/engine/clarificationEngine.js` | Query-specific follow-up synthesis, optional LLM refiner, Personalize weight boosts & profile fit |
| `server/engine/knowledgeBase.js` | Curated reference database & fuzzy alias matching |
| `server/engine/webSearch.js` | Retried & cached retrieval from OpenAlex, Crossref, PubMed, DDG IA, StackExchange, HN, Wikipedia/Wikidata |
| `server/engine/aiWorker.js` | Autonomous per-option research worker, Ollama synthesis, spec extraction & semantic scoring |
| `server/engine/workerManager.js` | Async job execution & SSE event broadcasting |
| `server/engine/researcher.js` | Coordinates server LLM, Knowledge Base & Autonomous AI Worker |
| `server/engine/analysisEngine.js` | Option-level pros, cons, risks, benefits, limitations, suitability, long-term value & real-world guidance |
| `server/engine/weightedScoring.js` | Deterministic weight normalization (sum = 100%), raw/relative scores & ranking |
| `server/engine/recommendationEngine.js` | Rationale builder, situational awards & evidence summary |
| `server/engine/pipeline.js` | Orchestrates Stages 1–6 and non-compounding `reweightAnalysis` |
| `server/engine/searchChatEngine.js` | Natural-language AI Search & citation/limitation separator |
| `server/engine/geminiClient.js` | Server-side Gemini client supporting AI Studio (`AIza...`) & Vertex Express (`AQ....`) keys |
| `src/App.jsx` & `src/api.js` | Main layout, responsive header/mobile drawer, SSE progress stream & typed API client |
| `src/components/SmartInputs.jsx` | `SmartInput` & `SmartTextarea` (clear placeholder on focus/click, restore on empty blur) |
| `src/components/AiSearchPanel.jsx` | Search thread, SQLite chat history loading, verified citation cards & quick compare |
| `src/components/DecisionInputForm.jsx` | 2–5 options form, reactive category/budget preview & custom criteria mode |
| `src/components/ClarificationStep.jsx` | Context-aware follow-up questions with query signal badges & `Tunes:` indicators |
| `src/components/ComparisonDashboard.jsx` | Tabbed Final Report (`All`, `Personalize & Weights`, `Guidance & Matrix`, `Metrics & Evidence`) |
| `src/components/Charts.jsx` | Custom responsive SVG `ScoreRing`, Radar, Contribution & Bar charts |
| `src/components/HistoryView.jsx` | Searchable SQLite comparison archive modal |
| `src/components/ArchitectureView.jsx` | Interactive 8-stage system architecture overview modal |
| `src/components/SettingsModal.jsx` | Server-side AI engine capability monitor & non-secret preference drawer |
| `tests/pipeline.test.js` | 16 automated tests across 2 suites (`node --test`) |

---

## 6. Environment Configuration, Running & Deployment

API keys live **exclusively in server environment variables** (never in frontend code or `localStorage`):

```env
PORT=3001
# GEMINI_API_KEY=your_key_here
# OPENAI_API_KEY=your_key_here
# OLLAMA_URL=http://127.0.0.1:11434
```

### Local Commands
```bash
npm install
npm run build        # Builds React + Tailwind production assets into dist/
npm start            # Starts Express + SQLite server on http://localhost:3001
npm run dev          # Concurrent watch server + Vite dev server
npm test             # Runs Node.js built-in test suite (tests/*.test.js)
```

### Render Deployment ([render.yaml](render.yaml))
- Build Command: `npm install && npm run build`
- Start Command: `npm start`
- Health Check Path: `/api/health`
- Runtime: Node 24 (`NODE_VERSION=24`)

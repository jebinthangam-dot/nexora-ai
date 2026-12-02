# Nexora AI — Intelligent Decision Support & Multi-Criteria Comparative Recommendation System

Nexora AI is a full-stack web-based intelligent decision support system designed to simplify complex comparisons. Users can enter just the names of two or more products or options (plus an optional decision description and preferences) **without manually entering specifications**—Nexora AI researches the options, extracts evaluation criteria via NLP, performs pros/cons/risk/benefit analysis, computes normalized weighted scores, and delivers visual comparisons and personalized recommendations backed by persistent SQLite history.

## System Architecture (Block Diagram Mapping)

1. **User Input Module** ([DecisionInputForm.jsx](src/components/DecisionInputForm.jsx)) — Collects decision description, 2–5 alternatives, preferences, and optional custom criteria/weights.
2. **Input Processing** ([inputProcessor.js](server/engine/inputProcessor.js)) — Performs text cleaning, tokenization, entity extraction, budget parsing, and avoidance constraint detection.
3. **NLP Processing** ([nlpProcessor.js](server/engine/nlpProcessor.js)) — Performs domain classification, intent recognition, and automatic criteria & weight extraction.
4. **AI Analysis Engine** ([researcher.js](server/engine/researcher.js), [analysisEngine.js](server/engine/analysisEngine.js)) — Combines a curated multi-domain spec database, live Wikipedia knowledge lookup, optional OpenAI/Gemini LLM research, and domain synthesis to produce pros, cons, risk identification, and benefit evaluation.
5. **Weighted Scoring** ([weightedScoring.js](server/engine/weightedScoring.js)) — Normalizes criterion weights ($\sum w_i = 1$), computes 0–100 & relative normalized scores, and ranks alternatives.
6. **Recommendation Engine** ([recommendationEngine.js](server/engine/recommendationEngine.js)) — Produces the #1 recommendation, confidence score, key drivers, and runner-up trade-off guidance.
7. **Visualization Module** ([ComparisonDashboard.jsx](src/components/ComparisonDashboard.jsx), [Charts.jsx](src/components/Charts.jsx)) — Renders a multi-criteria SVG Radar chart, stacked weighted contribution chart, criterion bar chart, comparison matrix table, and live What-If weight sliders.
8. **Decision History & Database** ([database.js](server/db/database.js)) — Persists all analyses in SQLite (`node:sqlite`) with search, domain filtering, reload, re-weighting, and deletion.

## Running Locally

```bash
npm install
npm run build
npm start
```

Open `http://localhost:3001` in your browser.

For development with hot-reloading frontend + backend:
```bash
npm run dev
```

## Running Tests

```bash
npm test
```

## API Endpoints

- `GET /api/health` — Service health and history count
- `GET /api/domains` — Supported domains and default criteria templates
- `POST /api/analyze` — Run full 6-stage Nexora AI pipeline and persist to SQLite
- `POST /api/reweight` — Live What-If criterion weight recalculation (with optional DB persistence)
- `GET /api/history` — List/search/filter saved decisions
- `GET /api/history/:id` — Retrieve full saved decision analysis
- `DELETE /api/history/:id` — Delete a saved decision

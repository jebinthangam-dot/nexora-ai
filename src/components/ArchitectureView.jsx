import React from 'react';
import {
  User,
  FileText,
  Brain,
  SearchCheck,
  Scale,
  Award,
  BarChart3,
  Database,
  ArrowRight,
} from 'lucide-react';

const STAGES = [
  {
    step: '01',
    title: 'User Input & Search',
    icon: User,
    badge: 'border-indigo-500/35 bg-indigo-500/15 text-indigo-300',
    items: ['2–5 Alternatives', 'Situation & Budget', 'Priorities & Constraints', 'Smart Search Prompts'],
  },
  {
    step: '02',
    title: 'Input Processing',
    icon: FileText,
    badge: 'border-cyan-500/35 bg-cyan-500/15 text-cyan-300',
    items: ['Text Cleaning', 'Tokenization', 'Budget & Entity Extraction', 'Constraint Detection'],
  },
  {
    step: '03',
    title: 'NLP Category & Weights',
    icon: Brain,
    badge: 'border-purple-500/35 bg-purple-500/15 text-purple-300',
    items: ['Category Detection', 'Category-Specific Criteria', 'Justified Weights (100%)', 'Explicit Assumptions'],
  },
  {
    step: '04',
    title: 'Hybrid AI Worker',
    icon: SearchCheck,
    badge: 'border-emerald-500/35 bg-emerald-500/15 text-emerald-300',
    items: ['OpenAlex, Crossref, PubMed', 'Curated Spec DB & Web APIs', 'Citation Verification', 'Real-World Guidance'],
  },
  {
    step: '05',
    title: 'Weighted Scoring',
    icon: Scale,
    badge: 'border-amber-500/35 bg-amber-500/15 text-amber-300',
    items: ['Deterministic Calculations', 'Normalized Weights (1.0)', 'Profile Fit Adjustment', 'Live What-If Recalc'],
  },
  {
    step: '06',
    title: 'Decision Report',
    icon: Award,
    badge: 'border-rose-500/35 bg-rose-500/15 text-rose-300',
    items: ['Best Overall / Budget / Perf', 'Option-Level Suitability', 'Long-Term Value', 'Honest Limitations'],
  },
  {
    step: '07',
    title: 'Visual Dashboard',
    icon: BarChart3,
    badge: 'border-sky-500/35 bg-sky-500/15 text-sky-300',
    items: ['Responsive SVG Charts', 'Spec Matrix Table', 'Interactive Sliders', 'Print & JSON Export'],
  },
  {
    step: '08',
    title: 'SQLite & Persistence',
    icon: Database,
    badge: 'border-slate-600 bg-slate-800 text-slate-200',
    items: ['Versioned Migrations', 'Decisions & Notes DB', 'Gemini Chat & History DB', 'Server-Side Env Keys'],
  },
];

export function ArchitectureView() {
  return (
    <div className="nexora-panel rounded-2xl p-4 sm:p-6 space-y-6">
      <div className="border-b border-slate-800 pb-4">
        <h2 className="text-base sm:text-lg font-bold text-slate-100">
          Nexora AI Hybrid System Architecture
        </h2>
        <p className="text-xs sm:text-sm text-slate-400 mt-1">
          Deterministic scoring &amp; weight math paired with verified research APIs (OpenAlex, Crossref, PubMed, DuckDuckGo, StackExchange) and optional server-side LLMs.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {STAGES.map((stage, idx) => {
          const Icon = stage.icon;
          return (
            <div
              key={stage.step}
              className="nexora-subpanel relative rounded-xl p-4 space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-bold ${stage.badge}`}>
                  <Icon className="h-3.5 w-3.5" />
                  Stage {stage.step}
                </span>
                {idx < STAGES.length - 1 && (
                  <ArrowRight className="hidden lg:block h-4 w-4 text-slate-600" />
                )}
              </div>
              <h3 className="text-sm font-bold text-slate-100">{stage.title}</h3>
              <ul className="space-y-1.5 text-xs text-slate-400">
                {stage.items.map((item) => (
                  <li key={item} className="flex items-center gap-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-cyan-400 shrink-0" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>

      <div className="rounded-xl border border-indigo-500/30 bg-indigo-500/10 p-4 text-xs text-indigo-200 leading-relaxed">
        <strong>Security &amp; Evidence Integrity:</strong> All numeric scoring and weight normalization runs deterministically on the backend. API keys live strictly in server environment variables, and external academic/web references are separated from general reasoning and flagged if unverified or outdated.
      </div>
    </div>
  );
}

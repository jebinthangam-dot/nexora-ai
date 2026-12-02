import React from 'react';
import {
  User,
  FileText,
  Brain,
  SearchCheck,
  Scale,
  Award,
  BarChart3,
  History,
  Database,
  ArrowRight,
} from 'lucide-react';

const STAGES = [
  {
    step: '01',
    title: 'User Input Module',
    icon: User,
    color: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    items: ['Decision Description', 'Alternatives (2–5 names)', 'Preferences & Budget', 'Evaluation Criteria'],
  },
  {
    step: '02',
    title: 'Input Processing',
    icon: FileText,
    color: 'bg-sky-50 text-sky-700 border-sky-200',
    items: ['Text Cleaning', 'Tokenization', 'Entity & Budget Extraction'],
  },
  {
    step: '03',
    title: 'NLP Processing',
    icon: Brain,
    color: 'bg-violet-50 text-violet-700 border-violet-200',
    items: ['Intent Recognition', 'Domain Classification', 'Criteria & Weight Extraction'],
  },
  {
    step: '04',
    title: 'AI Analysis Engine',
    icon: SearchCheck,
    color: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    items: ['Automated Research & Specs', 'Pros & Cons Analysis', 'Risk Identification', 'Benefit Evaluation'],
  },
  {
    step: '05',
    title: 'Weighted Scoring',
    icon: Scale,
    color: 'bg-amber-50 text-amber-700 border-amber-200',
    items: ['Weight Assignment', 'Score Normalization (0–100)', 'Alternative Ranking'],
  },
  {
    step: '06',
    title: 'Recommendation Engine',
    icon: Award,
    color: 'bg-rose-50 text-rose-700 border-rose-200',
    items: ['Top Option Selection', 'Confidence & Margin', 'Personalized Rationale'],
  },
  {
    step: '07',
    title: 'Visualization Module',
    icon: BarChart3,
    color: 'bg-cyan-50 text-cyan-700 border-cyan-200',
    items: ['Radar & Bar Charts', 'Comparison Matrix Table', 'Interactive What-If Sliders'],
  },
  {
    step: '08',
    title: 'Decision History & Database',
    icon: Database,
    color: 'bg-slate-100 text-slate-800 border-slate-300',
    items: ['Persistent SQLite Storage', 'Search & Filter History', 'Reload & Re-Weight'],
  },
];

export function ArchitectureView() {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-6">
      <div className="border-b border-slate-100 pb-4">
        <h2 className="text-lg font-bold text-slate-900">
          Nexora AI System Architecture (Block Diagram Implementation)
        </h2>
        <p className="text-sm text-slate-500">
          Every stage from the Nexora AI multi-criteria decision support block diagram is implemented end-to-end across the backend pipeline and interactive React dashboard.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {STAGES.map((stage, idx) => {
          const Icon = stage.icon;
          return (
            <div
              key={stage.step}
              className="relative rounded-xl border border-slate-200 bg-slate-50/60 p-4 space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-bold ${stage.color}`}>
                  <Icon className="h-3.5 w-3.5" />
                  Stage {stage.step}
                </span>
                {idx < STAGES.length - 1 && (
                  <ArrowRight className="hidden lg:block h-4 w-4 text-slate-300" />
                )}
              </div>
              <h3 className="text-sm font-bold text-slate-900">{stage.title}</h3>
              <ul className="space-y-1 text-xs text-slate-600">
                {stage.items.map((item) => (
                  <li key={item} className="flex items-center gap-1.5">
                    <span className="h-1 w-1 rounded-full bg-slate-400" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>

      <div className="rounded-xl border border-indigo-100 bg-indigo-50/60 p-4 text-xs text-indigo-900 leading-relaxed">
        <strong>Hybrid Research Intelligence:</strong> Nexora AI works out-of-the-box with zero configuration using its verified multi-domain specification knowledge base, NLP domain synthesizer, and optional live Wikipedia knowledge lookup. You can also connect an OpenAI or Gemini API key in <strong>AI Settings</strong> for real-time generative research on niche or newly released products.
      </div>
    </div>
  );
}

import React, { useState, useEffect, useRef } from 'react';
import {
  History,
  Settings,
  AlertCircle,
  Loader2,
  CheckCircle2,
  Bot,
  Terminal,
  X,
  Menu,
  Sparkles,
  Scale,
  Layers,
} from 'lucide-react';
import { api } from './api.js';
import { DecisionInputForm } from './components/DecisionInputForm.jsx';
import { ClarificationStep } from './components/ClarificationStep.jsx';
import { ComparisonDashboard } from './components/ComparisonDashboard.jsx';
import { HistoryView } from './components/HistoryView.jsx';
import { SettingsModal } from './components/SettingsModal.jsx';
import { GeminiChatPanel } from './components/GeminiChatPanel.jsx';
import { ArchitectureView } from './components/ArchitectureView.jsx';

const PIPELINE_STEPS = [
  'Stage 1–2: Input Processing (Cleaning, Tokenization & Entity/Budget Extraction)',
  'Stage 3: NLP Category Detection & Justified Criteria Weighting',
  'Stage 4a: Hybrid AI Worker (OpenAlex, Crossref, PubMed, Spec DB & Web APIs)',
  'Stage 4b: Option-Level Analysis (Real-World Guidance, Pros, Cons, Risks)',
  'Stage 5: Deterministic Weighted Scoring & Profile Fit Ranking',
  'Stage 6: Final Evidence-Based Decision Report & Recommendations',
];

export default function App() {
  const [pendingPayload, setPendingPayload] = useState(null);
  const [clarifyData, setClarifyData] = useState(null);
  const [currentAnalysis, setCurrentAnalysis] = useState(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [activeStageIdx, setActiveStageIdx] = useState(0);
  const [workerLogs, setWorkerLogs] = useState([]);
  const [isReweighting, setIsReweighting] = useState(false);
  const [error, setError] = useState('');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [architectureOpen, setArchitectureOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [healthInfo, setHealthInfo] = useState(null);
  const resultsRef = useRef(null);

  // Non-secret preferences only (API keys live strictly on the server)
  const [aiSettings, setAiSettings] = useState(() => {
    try {
      const saved = localStorage.getItem('nexora_ai_prefs');
      if (saved) {
        const parsed = JSON.parse(saved);
        const allowed = ['auto', 'gemini', 'openai', 'autonomous'];
        return {
          preferredProvider: allowed.includes(parsed.preferredProvider) ? parsed.preferredProvider : 'auto',
          model: parsed.model || '',
          enableWebResearch: parsed.enableWebResearch !== false,
        };
      }
    } catch {}
    return { preferredProvider: 'auto', model: '', enableWebResearch: true };
  });

  useEffect(() => {
    // Ensure legacy secret key entries are never kept in browser storage
    try {
      localStorage.removeItem('nexora_ai_settings');
    } catch {}

    api.health()
      .then((h) => setHealthInfo(h || null))
      .catch(() => {});
  }, []);

  const handleSaveSettings = (next) => {
    const allowed = ['auto', 'gemini', 'openai', 'autonomous'];
    const safePrefs = {
      preferredProvider: allowed.includes(next.preferredProvider) ? next.preferredProvider : 'auto',
      model: next.model || '',
      enableWebResearch: next.enableWebResearch !== false,
    };
    setAiSettings(safePrefs);
    try {
      localStorage.setItem('nexora_ai_prefs', JSON.stringify(safePrefs));
    } catch {}
  };

  const waitForJobStream = (jobId) =>
    new Promise((resolve, reject) => {
      let settled = false;
      const finish = (fn, val) => {
        if (settled) return;
        settled = true;
        fn(val);
      };

      let es = null;
      let pollTimer = null;

      const pollOnce = async () => {
        try {
          const job = await api.getWorkerJob(jobId);
          setActiveStageIdx(Math.max(0, (job.stageIndex || 1) - 1));
          setWorkerLogs(job.logs || []);
          if (job.status === 'completed' && job.result) {
            clearInterval(pollTimer);
            es?.close();
            finish(resolve, job.result);
          } else if (job.status === 'failed') {
            clearInterval(pollTimer);
            es?.close();
            finish(reject, new Error(job.error || 'AI Worker job failed'));
          }
        } catch {}
      };

      if (typeof EventSource !== 'undefined') {
        es = new EventSource(`/api/jobs/${encodeURIComponent(jobId)}/stream`);
        const updateFromJob = (job) => {
          if (!job) return;
          setActiveStageIdx(Math.max(0, (job.stageIndex || 1) - 1));
          if (Array.isArray(job.logs)) setWorkerLogs(job.logs);
        };
        es.addEventListener('snapshot', (e) => updateFromJob(JSON.parse(e.data)));
        es.addEventListener('stage', (e) => updateFromJob(JSON.parse(e.data).job));
        es.addEventListener('log', (e) => updateFromJob(JSON.parse(e.data).job));
        es.addEventListener('completed', (e) => {
          const data = JSON.parse(e.data);
          updateFromJob(data.job);
          clearInterval(pollTimer);
          es.close();
          finish(resolve, data.job.result);
        });
        es.addEventListener('failed', (e) => {
          const data = JSON.parse(e.data);
          updateFromJob(data.job);
          clearInterval(pollTimer);
          es.close();
          finish(reject, new Error(data.job?.error || 'AI Worker job failed'));
        });
        es.onerror = () => {
          es?.close();
          if (!pollTimer && !settled) {
            pollTimer = setInterval(pollOnce, 450);
          }
        };
      } else {
        pollTimer = setInterval(pollOnce, 450);
      }
    });

  const executeWorkerAnalysis = async (
    formPayload,
    clarificationAnswers = {},
    reviewedCriteria = null,
    userHardConstraints = []
  ) => {
    setError('');
    setIsAnalyzing(true);
    setActiveStageIdx(0);
    setWorkerLogs(['Dispatching job to Nexora Hybrid AI Worker...']);

    try {
      const job = await api.startWorkerJob({
        ...formPayload,
        customCriteria: reviewedCriteria || formPayload.customCriteria,
        userHardConstraints,
        clarificationAnswers,
        options: {
          enableWebResearch: aiSettings.enableWebResearch,
          preferredProvider: aiSettings.preferredProvider,
          model: aiSettings.model || undefined,
        },
      });

      setWorkerLogs(job.logs || []);
      const result = await waitForJobStream(job.jobId);
      setCurrentAnalysis(result);
      setClarifyData(null);
      setPendingPayload(null);
      setTimeout(() => {
        resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 100);
    } catch (err) {
      setError(err.message || 'Analysis failed.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleInitialFormSubmit = async (formPayload) => {
    setError('');
    if (!formPayload.askFollowUp) {
      await executeWorkerAnalysis(formPayload, {});
      return;
    }

    try {
      const clarify = await api.clarify({
        alternatives: formPayload.alternatives,
        description: formPayload.description,
        preferences: formPayload.preferences,
        customCriteria: formPayload.customCriteria,
        preferredProvider: aiSettings.preferredProvider,
        model: aiSettings.model || undefined,
      });
      setPendingPayload(formPayload);
      setClarifyData(clarify);
    } catch (err) {
      setError(err.message || 'Could not prepare follow-up questions.');
    }
  };

  const handleReweight = async (weightsMap) => {
    if (!currentAnalysis) return;
    setIsReweighting(true);
    try {
      const updated = await api.reweight({
        id: currentAnalysis.id,
        analysis: currentAnalysis,
        weights: weightsMap,
        persist: Boolean(currentAnalysis.id),
      });
      setCurrentAnalysis(updated);
    } catch (err) {
      setError(err.message);
    } finally {
      setIsReweighting(false);
    }
  };

  const handleUpdateProfile = async (nextAnswers) => {
    if (!currentAnalysis) return;
    setIsReweighting(true);
    try {
      const updated = await api.reweight({
        id: currentAnalysis.id,
        analysis: currentAnalysis,
        weights: {},
        clarificationAnswers: nextAnswers,
        persist: Boolean(currentAnalysis.id),
      });
      setCurrentAnalysis(updated);
    } catch (err) {
      setError(err.message);
    } finally {
      setIsReweighting(false);
    }
  };

  const handleLoadHistoryDecision = (record) => {
    setCurrentAnalysis(record);
    setHistoryOpen(false);
    setError('');
    setTimeout(() => {
      resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 100);
  };

  const configured = healthInfo?.configuredProviders || {};
  const activeWorkerLabel =
    aiSettings.preferredProvider === 'autonomous'
      ? 'Worker: Autonomous'
      : aiSettings.preferredProvider === 'openai' || (!configured.gemini && configured.openai)
      ? 'Worker: ChatGPT + Web'
      : configured.gemini || aiSettings.preferredProvider === 'gemini'
      ? 'Worker: Gemini + Web'
      : 'Worker: Auto Hybrid';

  const scrollToSection = (id) => {
    setMobileMenuOpen(false);
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#050a0e] text-slate-100 overflow-x-hidden">
      {/* Clean Responsive Sticky Header */}
      <header className="no-print sticky top-0 z-30 border-b border-teal-500/15 bg-[#050a0e]/90 backdrop-blur-xl">
        <div className="h-0.5 w-full bg-gradient-to-r from-emerald-400 via-teal-400 to-amber-400" />
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-10 shrink-0 items-center justify-center rounded-xl border border-emerald-500/35 bg-gradient-to-br from-slate-900 to-emerald-950/60 px-2.5 py-1 shadow-sm shadow-emerald-500/15">
              <img
                src="/nexora-logo.png"
                alt="Nexora AI Logo"
                className="h-7 sm:h-8 w-auto object-contain"
              />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-base sm:text-lg font-extrabold tracking-tight nexora-gradient-text truncate">
                  NEXORA AI
                </h1>
                <span className="hidden lg:inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                  <Bot className="h-3 w-3" />
                  {activeWorkerLabel}
                </span>
              </div>
              <p className="hidden sm:block text-xs text-slate-400 truncate">
                Universal Decision Intelligence · Evidence &amp; Multi-Criteria Comparison
              </p>
            </div>
          </div>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-1.5 rounded-2xl border border-slate-800/90 bg-slate-900/75 p-1">
            <button
              type="button"
              onClick={() => scrollToSection('gemini-chat-section')}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-teal-500/30 bg-teal-500/12 px-3 py-1.5 text-xs font-semibold text-teal-200 hover:border-teal-400/60 hover:bg-teal-500/20 cursor-pointer transition"
            >
              <Sparkles className="h-3.5 w-3.5 text-teal-300" />
              Gemini Chat
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('compare-section')}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-800/80 hover:text-emerald-300 cursor-pointer transition"
            >
              <Scale className="h-3.5 w-3.5 text-emerald-400" />
              Compare
            </button>
            <button
              type="button"
              onClick={() => setHistoryOpen(true)}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-800/80 hover:text-amber-300 cursor-pointer transition"
            >
              <History className="h-3.5 w-3.5 text-amber-400" />
              History
            </button>
            <button
              type="button"
              onClick={() => setArchitectureOpen(true)}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-800/80 hover:text-teal-300 cursor-pointer transition"
            >
              <Layers className="h-3.5 w-3.5 text-teal-400" />
              Architecture
            </button>
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-emerald-500/35 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25 cursor-pointer transition"
            >
              <Settings className="h-3.5 w-3.5 text-emerald-300" />
              AI Status
            </button>
          </nav>

          {/* Mobile Hamburger Button */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Toggle navigation menu"
            className="md:hidden inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-teal-500/25 bg-slate-900 text-slate-200 cursor-pointer"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {/* Mobile Collapsible Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-teal-500/15 bg-[#060c11] px-4 py-3 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => scrollToSection('gemini-chat-section')}
              className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-teal-500/35 bg-teal-500/12 px-3 py-2 text-xs font-semibold text-teal-200"
            >
              <Sparkles className="h-3.5 w-3.5 text-teal-300" />
              Gemini Chat
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('compare-section')}
              className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-200"
            >
              <Scale className="h-3.5 w-3.5 text-emerald-400" />
              Compare
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                setHistoryOpen(true);
              }}
              className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-200"
            >
              <History className="h-3.5 w-3.5 text-amber-400" />
              History
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                setArchitectureOpen(true);
              }}
              className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-200"
            >
              <Layers className="h-3.5 w-3.5 text-teal-400" />
              Architecture
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                setSettingsOpen(true);
              }}
              className="col-span-2 inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-emerald-500/35 bg-emerald-500/15 px-3 py-2 text-xs font-semibold text-emerald-200"
            >
              <Settings className="h-3.5 w-3.5" />
              {activeWorkerLabel} · Preferences
            </button>
          </div>
        )}
      </header>

      {/* Clearly Separated Vertical Sections */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-3 py-6 sm:px-6 space-y-8">
        {error && (
          <div className="flex items-center gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
            <span>{error}</span>
          </div>
        )}

        <GeminiChatPanel aiSettings={aiSettings} healthInfo={healthInfo} />

        {!clarifyData ? (
          <DecisionInputForm
            onSubmit={handleInitialFormSubmit}
            isLoading={isAnalyzing}
            refreshTrigger={currentAnalysis?.id || null}
          />
        ) : (
          !isAnalyzing && (
            <ClarificationStep
              clarifyData={clarifyData}
              onConfirm={(answers, reviewedCriteria, hardConstraints) =>
                executeWorkerAnalysis(pendingPayload, answers, reviewedCriteria, hardConstraints)
              }
              onSkip={(reviewedCriteria, hardConstraints) =>
                executeWorkerAnalysis(pendingPayload, {}, reviewedCriteria, hardConstraints)
              }
              onBack={() => setClarifyData(null)}
              isLoading={isAnalyzing}
            />
          )
        )}

        {/* Live Hybrid AI Worker Progress & Execution Log */}
        {isAnalyzing && (
          <div className="nexora-panel rounded-2xl p-5 sm:p-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="space-y-3">
              <div className="flex items-center gap-2.5 text-cyan-300 font-bold text-sm">
                <Loader2 className="h-5 w-5 animate-spin shrink-0" />
                <span>Nexora Hybrid AI Worker Active — Gathering Evidence...</span>
              </div>
              <div className="space-y-2">
                {PIPELINE_STEPS.map((label, idx) => {
                  const done = idx < activeStageIdx;
                  const active = idx === activeStageIdx;
                  return (
                    <div
                      key={label}
                      className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs ${
                        active
                          ? 'bg-indigo-500/20 font-semibold text-cyan-200 border border-indigo-500/30'
                          : done
                          ? 'text-emerald-300'
                          : 'text-slate-500'
                      }`}
                    >
                      {done ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                      ) : active ? (
                        <Loader2 className="h-4 w-4 animate-spin text-cyan-400 shrink-0" />
                      ) : (
                        <span className="h-4 w-4 rounded-full border border-slate-700 shrink-0" />
                      )}
                      <span>{label}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-950 p-4 text-slate-100 flex flex-col">
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-400 pb-2 border-b border-slate-800">
                <Terminal className="h-3.5 w-3.5" />
                <span>Live Worker Execution Log</span>
              </div>
              <div className="mt-2 flex-1 max-h-48 overflow-y-auto space-y-1 font-mono text-[11px] text-slate-300">
                {workerLogs.map((line, i) => (
                  <div key={i} className="leading-relaxed">
                    {line}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Final Decision Report & Comparison Dashboard */}
        {currentAnalysis && !isAnalyzing && (
          <div ref={resultsRef} className="pt-4 border-t border-slate-800">
            <ComparisonDashboard
              analysis={currentAnalysis}
              onReweight={handleReweight}
              onUpdateProfile={handleUpdateProfile}
              onMetaUpdated={(updated) => setCurrentAnalysis(updated)}
              isReweighting={isReweighting}
              onNewDecision={() => {
                setClarifyData(null);
                scrollToSection('compare-section');
              }}
              onCompareSuggestion={(pack) =>
                handleInitialFormSubmit({
                  title: pack.title || '',
                  alternatives: pack.alternatives || [],
                  description: pack.description || '',
                  preferences: pack.preferences || '',
                  askFollowUp: false,
                  customCriteria: null,
                })
              }
            />
          </div>
        )}
      </main>

      <footer className="no-print border-t border-teal-500/15 bg-[#04080c] py-5 px-4 text-center text-xs text-slate-400">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-center gap-2.5">
          <img
            src="/nexora-logo.png"
            alt="Nexora AI"
            className="h-5 w-auto object-contain"
          />
          <span>
            Nexora AI — Evidence-Based Intelligent Decision Support &amp; Multi-Criteria Recommendation System
          </span>
        </div>
      </footer>

      {/* History Modal Drawer */}
      {historyOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-3 sm:p-4 backdrop-blur-sm">
          <div className="relative max-h-[88vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-slate-800 bg-slate-950 p-3 sm:p-4 shadow-2xl">
            <button
              type="button"
              onClick={() => setHistoryOpen(false)}
              aria-label="Close history"
              className="absolute right-5 top-5 z-10 min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-slate-300 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
            <HistoryView onLoadDecision={handleLoadHistoryDecision} />
          </div>
        </div>
      )}

      {/* Architecture Modal Drawer */}
      {architectureOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-3 sm:p-4 backdrop-blur-sm">
          <div className="relative max-h-[88vh] w-full max-w-5xl overflow-y-auto rounded-2xl border border-slate-800 bg-slate-950 p-3 sm:p-4 shadow-2xl">
            <button
              type="button"
              onClick={() => setArchitectureOpen(false)}
              aria-label="Close architecture"
              className="absolute right-5 top-5 z-10 min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-slate-300 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
            <ArchitectureView />
          </div>
        </div>
      )}

      <SettingsModal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={aiSettings}
        onSave={handleSaveSettings}
        healthInfo={healthInfo}
      />
    </div>
  );
}

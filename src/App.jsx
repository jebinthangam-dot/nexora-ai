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
  Moon,
  Sun,
} from 'lucide-react';
import { api } from './api.js';
import { DecisionInputForm } from './components/DecisionInputForm.jsx';
import { ClarificationStep } from './components/ClarificationStep.jsx';
import { ComparisonDashboard } from './components/ComparisonDashboard.jsx';
import { HistoryView } from './components/HistoryView.jsx';
import { SettingsModal } from './components/SettingsModal.jsx';
import { AiSearchPanel } from './components/AiSearchPanel.jsx';

const PIPELINE_STEPS = [
  'Stage 1–2: Input Processing (Cleaning, Tokenization & INR/Entity Extraction)',
  'Stage 3: NLP Processing (Intent Recognition & Criteria Extraction)',
  'Stage 4a: Autonomous AI Worker (Parallel Web & Spec Research)',
  'Stage 4b: AI Analysis Engine (Pros, Cons, Risks & Benefits)',
  'Stage 5: Weighted Scoring (Normalization & Profile Fit Ranking)',
  'Stage 6: Recommendation Engine (Personalized Rationale & Why-Best Guide)',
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
  const [workerHealth, setWorkerHealth] = useState(null);
  const [darkMode, setDarkMode] = useState(() => {
    try {
      return localStorage.getItem('nexora_dark_mode') === 'true';
    } catch {
      return false;
    }
  });
  const resultsRef = useRef(null);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    try {
      localStorage.setItem('nexora_dark_mode', String(darkMode));
    } catch {}
  }, [darkMode]);

  const [aiSettings, setAiSettings] = useState(() => {
    try {
      const saved = localStorage.getItem('nexora_ai_settings');
      return saved
        ? JSON.parse(saved)
        : { provider: '', apiKey: '', ollamaUrl: 'http://127.0.0.1:11434', model: '', enableWebResearch: true };
    } catch {
      return { provider: '', apiKey: '', ollamaUrl: 'http://127.0.0.1:11434', model: '', enableWebResearch: true };
    }
  });

  useEffect(() => {
    api.health()
      .then((h) => setWorkerHealth(h.worker || null))
      .catch(() => {});
  }, []);

  const handleSaveSettings = (next) => {
    setAiSettings(next);
    try {
      localStorage.setItem('nexora_ai_settings', JSON.stringify(next));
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
        } catch {
          // retry on next interval
        }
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

  const executeWorkerAnalysis = async (formPayload, clarificationAnswers = {}) => {
    setError('');
    setIsAnalyzing(true);
    setActiveStageIdx(0);
    setWorkerLogs(['Dispatching job to Nexora AI Worker...']);

    try {
      const job = await api.startWorkerJob({
        ...formPayload,
        clarificationAnswers,
        options: {
          enableWebResearch: aiSettings.enableWebResearch,
          ollamaUrl: aiSettings.ollamaUrl,
          model: aiSettings.model,
          llmConfig:
            (aiSettings.provider === 'gemini' || aiSettings.provider === 'openai') && aiSettings.apiKey
              ? { provider: aiSettings.provider, apiKey: aiSettings.apiKey, model: aiSettings.model || undefined }
              : null,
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

  const activeWorkerLabel =
    (aiSettings.provider === 'gemini' || aiSettings.provider === 'openai') && aiSettings.apiKey
      ? `AI Worker: ${aiSettings.provider.toUpperCase()}`
      : workerHealth?.ollamaAvailable
      ? `AI Worker: Ollama (${workerHealth.ollamaModels[0]})`
      : 'AI Worker: Autonomous';

  return (
    <div className="min-h-screen flex flex-col text-slate-900">
      {/* Clean Single Main Page Header with Top Brand Accent */}
      <header className="no-print sticky top-0 z-30 border-b border-indigo-100/90 bg-white/80 backdrop-blur-md shadow-[0_4px_24px_-12px_rgba(79,70,229,0.2)]">
        <div className="h-0.5 w-full bg-gradient-to-r from-fuchsia-500 via-indigo-500 to-cyan-400" />
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-11 shrink-0 items-center justify-center rounded-xl border border-indigo-200/80 bg-white px-2.5 py-1 shadow-xs">
              <img
                src="/nexora-logo.png"
                alt="Nexora AI Logo"
                className="h-8 sm:h-9 w-auto object-contain drop-shadow-[0_1px_6px_rgba(56,189,248,0.28)]"
              />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-extrabold tracking-tight nexora-gradient-text">
                  NEXORA AI
                </h1>
                <span className="hidden md:inline-flex items-center gap-1 rounded-full border border-emerald-200/70 bg-emerald-50 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                  <Bot className="h-3 w-3" />
                  {activeWorkerLabel}
                </span>
              </div>
              <p className="text-xs text-slate-500">
                Personalized Decision Support &amp; Multi-Criteria Comparative Analysis
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              aria-label="Toggle dark mode"
              title={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs transition hover:border-indigo-300 hover:bg-indigo-50/40 cursor-pointer"
            >
              {darkMode ? <Sun className="h-3.5 w-3.5 text-amber-500" /> : <Moon className="h-3.5 w-3.5 text-indigo-600" />}
            </button>

            <button
              type="button"
              onClick={() => setHistoryOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs transition hover:border-indigo-300 hover:bg-indigo-50/40 cursor-pointer"
            >
              <History className="h-3.5 w-3.5 text-indigo-600" />
              History
            </button>

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50/60 px-3.5 py-2 text-xs font-semibold text-indigo-700 shadow-2xs transition hover:bg-indigo-100/70 cursor-pointer"
            >
              <Settings className="h-3.5 w-3.5" />
              AI Worker
            </button>
          </div>
        </div>
      </header>

      {/* Single Unified Main Page */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 space-y-8">
        {error && (
          <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Gemini / ChatGPT-style AI Search Engine right on the Main Page */}
        <AiSearchPanel
          activeAnalysis={currentAnalysis}
          aiSettings={aiSettings}
          onQuickCompare={(optionsList) =>
            handleInitialFormSubmit({
              title: '',
              alternatives: optionsList,
              description: `Compare ${optionsList.join(' vs ')}`,
              preferences: '',
              askFollowUp: true,
              customCriteria: null,
            })
          }
        />

        {/* Step 1 or Step 2 Input Section right on the Main Page */}
        {!clarifyData ? (
          <DecisionInputForm onSubmit={handleInitialFormSubmit} isLoading={isAnalyzing} />
        ) : (
          !isAnalyzing && (
            <ClarificationStep
              clarifyData={clarifyData}
              onConfirm={(answers) => executeWorkerAnalysis(pendingPayload, answers)}
              onSkip={() => executeWorkerAnalysis(pendingPayload, {})}
              onBack={() => setClarifyData(null)}
              isLoading={isAnalyzing}
            />
          )
        )}

        {/* Live AI Worker Progress & Console */}
        {isAnalyzing && (
          <div className="nexora-glass-card rounded-2xl p-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="space-y-3">
              <div className="flex items-center gap-2.5 text-indigo-700 font-bold text-sm">
                <Loader2 className="h-5 w-5 animate-spin" />
                <span>Nexora AI Worker Active — Researching & Personalizing...</span>
              </div>
              <div className="space-y-2">
                {PIPELINE_STEPS.map((label, idx) => {
                  const done = idx < activeStageIdx;
                  const active = idx === activeStageIdx;
                  return (
                    <div
                      key={label}
                      className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs ${
                        active
                          ? 'bg-indigo-50 font-semibold text-indigo-800'
                          : done
                          ? 'text-emerald-700'
                          : 'text-slate-400'
                      }`}
                    >
                      {done ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                      ) : active ? (
                        <Loader2 className="h-4 w-4 animate-spin text-indigo-600 shrink-0" />
                      ) : (
                        <span className="h-4 w-4 rounded-full border border-slate-300 shrink-0" />
                      )}
                      <span>{label}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="rounded-xl bg-slate-900 p-4 text-slate-100 flex flex-col">
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-400 pb-2 border-b border-slate-800">
                <Terminal className="h-3.5 w-3.5" />
                <span>Live AI Worker Execution Log</span>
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

        {/* Comparison & Personalized Recommendation Results directly on the same Main Page */}
        {currentAnalysis && !isAnalyzing && (
          <div ref={resultsRef} className="pt-2 border-t border-slate-200">
            <ComparisonDashboard
              analysis={currentAnalysis}
              onReweight={handleReweight}
              onUpdateProfile={handleUpdateProfile}
              onMetaUpdated={(updated) => setCurrentAnalysis(updated)}
              isReweighting={isReweighting}
              onNewDecision={() => {
                setClarifyData(null);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
          </div>
        )}
      </main>

      <footer className="no-print border-t border-slate-200 bg-white py-4 px-4 text-center text-xs text-slate-500">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-center gap-2">
          <img
            src="/nexora-logo.png"
            alt="Nexora AI"
            className="h-5 w-auto object-contain"
          />
          <span>
            Nexora AI — AI-Powered Intelligent Decision Support &amp; Multi-Criteria Comparative Recommendation System
          </span>
        </div>
      </footer>

      {/* History Modal Drawer */}
      {historyOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="relative max-h-[88vh] w-full max-w-4xl overflow-y-auto rounded-2xl bg-slate-50 p-4 shadow-2xl">
            <button
              type="button"
              onClick={() => setHistoryOpen(false)}
              aria-label="Close history"
              className="absolute right-6 top-6 z-10 rounded-lg bg-white p-1.5 text-slate-500 shadow-xs hover:text-slate-800 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
            <HistoryView onLoadDecision={handleLoadHistoryDecision} />
          </div>
        </div>
      )}

      <SettingsModal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={aiSettings}
        onSave={handleSaveSettings}
        workerHealth={workerHealth}
      />
    </div>
  );
}

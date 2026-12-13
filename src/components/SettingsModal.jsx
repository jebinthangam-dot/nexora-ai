import React, { useState, useEffect } from 'react';
import { X, Server, Globe, ShieldCheck, Cpu, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';
import { api } from '../api.js';
import { SmartInput } from './SmartInputs.jsx';

const BEST_PROVIDERS = new Set(['auto', 'gemini', 'openai', 'autonomous']);

function normalizeProvider(p) {
  if (p === 'chatgpt') return 'openai';
  return BEST_PROVIDERS.has(p) ? p : 'auto';
}

export function SettingsModal({ isOpen, onClose, settings, onSave, healthInfo }) {
  const [preferredProvider, setPreferredProvider] = useState(
    normalizeProvider(settings.preferredProvider)
  );
  const [model, setModel] = useState(settings.model || '');
  const [enableWebResearch, setEnableWebResearch] = useState(
    settings.enableWebResearch !== false
  );
  const [testState, setTestState] = useState(null);
  const [testing, setTesting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setPreferredProvider(normalizeProvider(settings.preferredProvider));
      setModel(settings.model || '');
      setEnableWebResearch(settings.enableWebResearch !== false);
      setTestState(null);
    }
  }, [isOpen, settings]);

  if (!isOpen) return null;

  const configured = healthInfo?.configuredProviders || {};

  const handleTestServerProvider = async () => {
    setTesting(true);
    setTestState(null);
    try {
      const res = await api.testLlm({
        provider: preferredProvider,
        model: model.trim() || undefined,
      });
      setTestState({ ok: res.ok, message: res.message });
    } catch (err) {
      setTestState({ ok: false, message: err.message || 'Verification failed.' });
    } finally {
      setTesting(false);
    }
  };

  const modelSuggestions =
    preferredProvider === 'gemini'
      ? ['gemini-2.5-flash', 'gemini-2.0-flash']
      : preferredProvider === 'openai'
      ? ['gpt-4o-mini', 'gpt-4o']
      : [];

  const handleSave = (e) => {
    e.preventDefault();
    onSave({
      preferredProvider,
      model: model.trim(),
      enableWebResearch,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm">
      <div className="nexora-panel w-full max-w-lg rounded-2xl p-6 space-y-5 text-slate-100">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3.5">
          <div className="flex items-center gap-2.5">
            <Server className="h-5 w-5 text-cyan-400" />
            <h3 className="text-base font-bold text-slate-100">
              Server AI Worker &amp; Research Preferences
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close AI Settings"
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-slate-100 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/10 p-3.5 text-xs text-emerald-200 flex items-start gap-2.5 leading-relaxed">
            <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
            <span>
              <strong>Security Enforced:</strong> Server API keys (<code>GEMINI_API_KEY</code>, <code>OPENAI_API_KEY</code>) live exclusively in server-side environment variables and never in frontend code or browser storage.
            </span>
          </div>

          {/* Clickable 4 AI Worker Engine Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
            {[
              { id: 'auto', label: '1. Auto Hybrid', status: 'Smart Routing', cls: 'text-cyan-400' },
              {
                id: 'gemini',
                label: '2. Google Gemini',
                status: configured.gemini ? 'Configured' : 'Not Set',
                cls: configured.gemini ? 'text-emerald-400' : 'text-slate-400',
              },
              {
                id: 'openai',
                label: '3. ChatGPT',
                status: configured.openai ? 'Configured' : 'Not Set',
                cls: configured.openai ? 'text-emerald-400' : 'text-slate-400',
              },
              { id: 'autonomous', label: '4. Autonomous', status: 'Always Active', cls: 'text-emerald-400' },
            ].map((card) => {
              const active = preferredProvider === card.id;
              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => {
                    setPreferredProvider(card.id);
                    setTestState(null);
                  }}
                  className={`rounded-xl border p-2.5 text-center transition-colors cursor-pointer ${
                    active
                      ? 'border-cyan-400/80 bg-cyan-500/15 shadow-sm'
                      : 'border-slate-800 bg-slate-950/70 hover:border-slate-700'
                  }`}
                >
                  <div className="text-[11px] text-slate-300 font-medium">{card.label}</div>
                  <div className={`mt-0.5 font-semibold ${card.cls}`}>{card.status}</div>
                </button>
              );
            })}
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-300">
              AI Worker Reasoning Engine (Top 4)
            </label>
            <select
              aria-label="AI Worker Reasoning Engine"
              value={preferredProvider}
              onChange={(e) => {
                setPreferredProvider(e.target.value);
                setTestState(null);
              }}
              className="w-full min-h-[42px] rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
            >
              <option value="auto">Auto (Best Available AI + Autonomous Web Worker)</option>
              <option value="gemini">Google Gemini (Cloud AI + Google Search Grounding)</option>
              <option value="openai">ChatGPT (OpenAI GPT + Server API)</option>
              <option value="autonomous">Autonomous Worker (Web + Academic + NLP Only)</option>
            </select>
          </div>

          {preferredProvider !== 'autonomous' ? (
            <div className="space-y-2">
              <div className="flex flex-col sm:flex-row sm:items-end gap-2">
                <div className="flex-1 space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-300">
                    Optional Model Override
                  </label>
                  <SmartInput
                    type="text"
                    value={model}
                    onChange={(e) => setModel(e.target.value)}
                    placeholder="Default (e.g. gemini-2.5-flash / gpt-4o-mini)"
                    className="w-full min-h-[42px] rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleTestServerProvider}
                  disabled={testing}
                  className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-indigo-500/40 bg-indigo-500/15 px-4 py-2 text-xs font-semibold text-indigo-300 hover:bg-indigo-500/25 disabled:opacity-50 cursor-pointer"
                >
                  {testing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Cpu className="h-3.5 w-3.5" />}
                  Test Engine
                </button>
              </div>
              {modelSuggestions.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="text-slate-400">Quick models:</span>
                  {modelSuggestions.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setModel(m)}
                      className={`rounded-lg border px-2 py-0.5 cursor-pointer transition-colors ${
                        model === m
                          ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                          : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/70 px-3.5 py-2.5 text-xs">
              <span className="text-slate-300">
                Runs offline/web-grounded with zero API key needed.
              </span>
              <button
                type="button"
                onClick={handleTestServerProvider}
                disabled={testing}
                className="inline-flex min-h-[34px] shrink-0 items-center justify-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/25 disabled:opacity-50 cursor-pointer"
              >
                {testing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Cpu className="h-3.5 w-3.5" />}
                Test Engine
              </button>
            </div>
          )}

          {testState && (
            <div
              className={`flex items-center gap-2 rounded-xl px-3 py-2 text-xs ${
                testState.ok
                  ? 'border border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                  : 'border border-rose-500/30 bg-rose-500/10 text-rose-300'
              }`}
            >
              {testState.ok ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              ) : (
                <AlertCircle className="h-4 w-4 shrink-0" />
              )}
              <span>{testState.message}</span>
            </div>
          )}

          <label className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/60 p-3.5 cursor-pointer">
            <div className="flex items-center gap-2.5">
              <Globe className="h-4 w-4 text-cyan-400 shrink-0" />
              <div>
                <div className="text-xs font-semibold text-slate-200">
                  Live Web &amp; Academic Research (OpenAlex, Crossref, PubMed, DDG)
                </div>
                <div className="text-[11px] text-slate-400">
                  Retrieves verifiable citations, specs, and publication dates during analysis
                </div>
              </div>
            </div>
            <input
              type="checkbox"
              checked={enableWebResearch}
              onChange={(e) => setEnableWebResearch(e.target.checked)}
              className="h-4 w-4 accent-emerald-500"
            />
          </label>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] rounded-xl border border-slate-700 px-4 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="nexora-btn-primary min-h-[42px] rounded-xl px-5 py-2 text-xs font-semibold cursor-pointer"
            >
              Save Preferences
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

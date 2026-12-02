import React, { useState, useEffect } from 'react';
import { X, KeyRound, Globe, ShieldCheck, Cpu, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';
import { api } from '../api.js';

export function SettingsModal({ isOpen, onClose, settings, onSave, workerHealth }) {
  const [provider, setProvider] = useState(settings.provider || '');
  const [apiKey, setApiKey] = useState(settings.apiKey || '');
  const [ollamaUrl, setOllamaUrl] = useState(settings.ollamaUrl || 'http://127.0.0.1:11434');
  const [model, setModel] = useState(settings.model || '');
  const [enableWebResearch, setEnableWebResearch] = useState(
    settings.enableWebResearch !== false
  );
  const [testState, setTestState] = useState(null);
  const [testing, setTesting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setProvider(settings.provider || '');
      setApiKey(settings.apiKey || '');
      setOllamaUrl(settings.ollamaUrl || 'http://127.0.0.1:11434');
      setModel(settings.model || '');
      setEnableWebResearch(settings.enableWebResearch !== false);
      setTestState(null);
    }
  }, [isOpen, settings]);

  if (!isOpen) return null;

  const handleTestKey = async () => {
    setTesting(true);
    setTestState(null);
    try {
      const res = await api.testLlm({ provider, apiKey, ollamaUrl, model });
      setTestState({ ok: res.ok, message: res.message });
    } catch (err) {
      setTestState({ ok: false, message: err.message || 'Verification failed.' });
    } finally {
      setTesting(false);
    }
  };

  const handleSave = (e) => {
    e.preventDefault();
    onSave({
      provider: provider.trim(),
      apiKey: apiKey.trim(),
      ollamaUrl: ollamaUrl.trim() || 'http://127.0.0.1:11434',
      model: model.trim(),
      enableWebResearch,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl space-y-5">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <KeyRound className="h-5 w-5 text-indigo-600" />
            <h3 className="text-base font-bold text-slate-900">AI Worker & Research Settings</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-600 flex items-start gap-2">
            <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
            <span>
              The built-in <strong>Autonomous AI Worker</strong> researches any product via live Wikipedia, DuckDuckGo web snippets, and NLP spec extraction with zero API key. You can optionally connect local Ollama, Gemini, or OpenAI.
            </span>
          </div>

          {workerHealth?.ollamaAvailable && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800 flex items-center gap-2">
              <Cpu className="h-4 w-4 shrink-0" />
              <span>
                Local Ollama detected ({workerHealth.ollamaModels.join(', ')}) — automatically used when active!
              </span>
            </div>
          )}

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700">
              AI Worker Engine Mode
            </label>
            <select
              value={provider}
              onChange={(e) => setProvider(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="">Autonomous Web + NLP Worker (Zero-Config + Auto-Ollama)</option>
              <option value="ollama">Local Ollama LLM (Free Offline AI)</option>
              <option value="gemini">Google Gemini API</option>
              <option value="openai">OpenAI API</option>
            </select>
          </div>

          {(provider === 'gemini' || provider === 'openai') && (
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-700">
                API Key (stored locally in your browser)
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="password"
                  value={apiKey}
                  onChange={(e) => {
                    setApiKey(e.target.value);
                    setTestState(null);
                  }}
                  placeholder={provider === 'gemini' ? 'AIza... or AQ....' : 'sk-...'}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <button
                  type="button"
                  onClick={handleTestKey}
                  disabled={testing || !apiKey.trim()}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 disabled:opacity-50 cursor-pointer"
                >
                  {testing && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Test Key
                </button>
              </div>
              {testState && (
                <div
                  className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs ${
                    testState.ok
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-rose-50 text-rose-700'
                  }`}
                >
                  {testState.ok ? (
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                  ) : (
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                  )}
                  <span>{testState.message}</span>
                </div>
              )}
            </div>
          )}

          {provider === 'ollama' && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-700">Ollama URL</label>
                <input
                  type="text"
                  value={ollamaUrl}
                  onChange={(e) => setOllamaUrl(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-700">Model (optional)</label>
                <input
                  type="text"
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                  placeholder={workerHealth?.ollamaModels?.[0] || 'llama3.2'}
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                />
              </div>
            </div>
          )}

          <label className="flex items-center justify-between rounded-xl border border-slate-200 p-3 cursor-pointer">
            <div className="flex items-center gap-2.5">
              <Globe className="h-4 w-4 text-sky-600" />
              <div>
                <div className="text-xs font-semibold text-slate-800">
                  Live Web & Wikipedia Worker Lookup
                </div>
                <div className="text-[11px] text-slate-500">
                  Fetch real-time specs, snippets & summaries for any unknown product
                </div>
              </div>
            </div>
            <input
              type="checkbox"
              checked={enableWebResearch}
              onChange={(e) => setEnableWebResearch(e.target.checked)}
              className="h-4 w-4 accent-indigo-600"
            />
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              Save Settings
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

import React, { useState, useEffect, useRef } from 'react';
import {
  Search,
  Send,
  ExternalLink,
  Trash2,
  Loader2,
  ArrowDownRight,
  Bot,
  Copy,
  Check,
  MessageSquarePlus,
  ThumbsUp,
  ThumbsDown,
} from 'lucide-react';
import { api } from '../api.js';

function TypewriterMarkdown({ text }) {
  const [visibleLen, setVisibleLen] = useState(0);

  useEffect(() => {
    setVisibleLen(0);
    if (!text) return;
    const step = Math.max(12, Math.ceil(text.length / 26));
    const timer = setInterval(() => {
      setVisibleLen((prev) => {
        if (prev + step >= text.length) {
          clearInterval(timer);
          return text.length;
        }
        return prev + step;
      });
    }, 18);
    return () => clearInterval(timer);
  }, [text]);

  return <div className="space-y-2.5">{renderMarkdownBlock(text.slice(0, visibleLen))}</div>;
}

const STARTER_PROMPTS = [
  'MCA vs MBA for CS student',
  'Best 5G phone under ₹75,000',
  'Tata Nexon EV vs Hyundai Creta',
  'What is Quantum Computing?',
];

function formatBold(str) {
  const parts = String(str).split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={idx} className="font-semibold text-slate-900">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code key={idx} className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[11px] text-indigo-700">
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function renderMarkdownBlock(text) {
  const blocks = String(text || '').split('\n\n');
  return blocks.map((block, bIdx) => {
    const lines = block.split('\n').filter((l) => l.trim().length > 0);
    if (lines.length === 0) return null;

    // Detect Markdown Table block
    if (lines.length >= 2 && lines[0].trim().startsWith('|') && lines[1].includes('---')) {
      const parseRow = (rowLine) =>
        rowLine
          .trim()
          .replace(/^\|/, '')
          .replace(/\|$/, '')
          .split('|')
          .map((cell) => cell.trim());

      const headers = parseRow(lines[0]);
      const bodyRows = lines.slice(2).map(parseRow);

      return (
        <div key={bIdx} className="overflow-x-auto rounded-xl border border-slate-200 my-1">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-100 text-slate-700 font-semibold">
              <tr>
                {headers.map((h, i) => (
                  <th key={i} className="px-3 py-2 border-b border-slate-200">
                    {formatBold(h)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {bodyRows.map((row, rIdx) => (
                <tr key={rIdx} className="hover:bg-slate-50/70">
                  {row.map((cell, cIdx) => (
                    <td key={cIdx} className="px-3 py-2 text-slate-700 align-top">
                      {formatBold(cell)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    }

    return (
      <div key={bIdx} className="space-y-1.5">
        {lines.map((line, lIdx) => {
          if (line.startsWith('### ') || line.startsWith('## ') || line.startsWith('# ')) {
            const headingText = line.replace(/^#{1,3}\s+/, '');
            return (
              <h4 key={lIdx} className="text-sm font-bold text-slate-900 pt-1">
                {formatBold(headingText)}
              </h4>
            );
          }
          if (line.startsWith('- ') || line.startsWith('* ')) {
            return (
              <div key={lIdx} className="flex items-start gap-2 text-xs text-slate-700 leading-relaxed pl-1">
                <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-indigo-500 shrink-0" />
                <span>{formatBold(line.slice(2))}</span>
              </div>
            );
          }
          const numMatch = line.match(/^(\d+)\.\s+(.*)$/);
          if (numMatch) {
            return (
              <div key={lIdx} className="flex items-start gap-2 text-xs text-slate-700 leading-relaxed pl-1">
                <span className="font-semibold text-indigo-600 shrink-0">{numMatch[1]}.</span>
                <span>{formatBold(numMatch[2])}</span>
              </div>
            );
          }
          return (
            <p key={lIdx} className="text-xs text-slate-700 leading-relaxed">
              {formatBold(line)}
            </p>
          );
        })}
      </div>
    );
  });
}

export function AiSearchPanel({ activeAnalysis, aiSettings, onQuickCompare }) {
  const [query, setQuery] = useState('');
  const [messages, setMessages] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [copiedIdx, setCopiedIdx] = useState(null);
  const [reactions, setReactions] = useState({});
  const [error, setError] = useState('');
  const threadRef = useRef(null);

  useEffect(() => {
    if (threadRef.current) {
      threadRef.current.scrollTop = threadRef.current.scrollHeight;
    }
  }, [messages.length, isSearching]);

  const submitQuery = async (promptText) => {
    const trimmed = String(promptText || '').trim();
    if (!trimmed || isSearching) return;

    setError('');
    const nextUserMsg = { role: 'user', content: trimmed };
    const prevHistory = messages.map((m) => ({ role: m.role, content: m.content }));
    setMessages((prev) => [...prev, nextUserMsg]);
    setQuery('');
    setIsSearching(true);

    try {
      const res = await api.chat({
        query: trimmed,
        history: prevHistory,
        activeAnalysis,
        enableWebResearch: aiSettings.enableWebResearch !== false,
        llmConfig:
          (aiSettings.provider === 'gemini' || aiSettings.provider === 'openai') && aiSettings.apiKey
            ? { provider: aiSettings.provider, apiKey: aiSettings.apiKey, model: aiSettings.model || undefined }
            : { ollamaUrl: aiSettings.ollamaUrl, model: aiSettings.model },
      });

      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: res.reply,
          engine: res.engine,
          sources: res.sources || [],
          suggestedCompareOptions: res.suggestedCompareOptions || null,
          followUpPrompts: res.followUpPrompts || [],
        },
      ]);
    } catch (err) {
      setError(err.message || 'AI Search failed.');
    } finally {
      setIsSearching(false);
    }
  };

  const handleFormSubmit = (e) => {
    e.preventDefault();
    submitQuery(query);
  };

  const handleCopy = async (text, idx) => {
    await navigator.clipboard.writeText(text);
    setCopiedIdx(idx);
    setTimeout(() => setCopiedIdx(null), 1500);
  };

  return (
    <section className="no-print nexora-glass-card rounded-2xl p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <div className="flex h-10 shrink-0 items-center justify-center rounded-xl border border-indigo-200/80 bg-white px-2 py-1 shadow-xs">
            <img
              src="/nexora-logo.png"
              alt="Nexora AI"
              className="h-7 w-auto object-contain drop-shadow-[0_1px_4px_rgba(56,189,248,0.25)]"
            />
          </div>
          <div>
            <h2 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
              <span>Nexora AI Search &amp; Assistant</span>
              {aiSettings?.provider === 'gemini' && aiSettings?.apiKey ? (
                <span className="rounded-full bg-emerald-50 border border-emerald-200/80 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                  Gemini Active
                </span>
              ) : (
                <span className="rounded-full bg-gradient-to-r from-fuchsia-500/15 via-indigo-500/15 to-cyan-500/15 border border-indigo-200/80 px-2 py-0.5 text-[10px] font-bold text-indigo-700">
                  Smart Mode (Add Gemini Key in AI Worker)
                </span>
              )}
            </h2>
            <p className="text-[11px] text-slate-500">
              Instant comparisons, top picks under ₹ budget, live fact search &amp; follow-up Q&amp;A.
            </p>
          </div>
        </div>

        {messages.length > 0 && (
          <button
            type="button"
            onClick={() => {
              setMessages([]);
              setError('');
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-500 hover:bg-slate-50 hover:text-rose-600 cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear Chat
          </button>
        )}
      </div>

      {/* Starter Prompts when idle */}
      {messages.length === 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-semibold text-slate-400">Try asking:</span>
          {STARTER_PROMPTS.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => submitQuery(p)}
              className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700 hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 cursor-pointer transition"
            >
              {p}
            </button>
          ))}
        </div>
      )}

      {/* Chat Thread */}
      {messages.length > 0 && (
        <div
          ref={threadRef}
          className="max-h-[460px] overflow-y-auto space-y-3 rounded-xl border border-slate-100 bg-slate-50/70 p-4"
        >
          {messages.map((msg, idx) =>
            msg.role === 'user' ? (
              <div key={idx} className="flex justify-end">
                <div className="max-w-[85%] rounded-2xl rounded-br-xs bg-gradient-to-r from-fuchsia-600 via-indigo-600 to-cyan-600 px-4 py-2.5 text-xs font-medium text-white shadow-sm">
                  {msg.content}
                </div>
              </div>
            ) : (
              <div key={idx} className="flex justify-start">
                <div className="w-full max-w-[96%] rounded-2xl rounded-bl-xs border border-slate-200 bg-white p-4 shadow-xs space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-indigo-600">
                      <Bot className="h-3.5 w-3.5" />
                      <span>{msg.engine || 'Nexora AI Search'}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setReactions((r) => ({ ...r, [idx]: r[idx] === 'up' ? null : 'up' }))}
                        aria-label="Helpful"
                        className={`rounded p-1 cursor-pointer ${
                          reactions[idx] === 'up' ? 'bg-emerald-50 text-emerald-600' : 'text-slate-400 hover:text-slate-700'
                        }`}
                      >
                        <ThumbsUp className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setReactions((r) => ({ ...r, [idx]: r[idx] === 'down' ? null : 'down' }))}
                        aria-label="Not helpful"
                        className={`rounded p-1 cursor-pointer ${
                          reactions[idx] === 'down' ? 'bg-rose-50 text-rose-600' : 'text-slate-400 hover:text-slate-700'
                        }`}
                      >
                        <ThumbsDown className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCopy(msg.content, idx)}
                        className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-slate-700 cursor-pointer"
                      >
                        {copiedIdx === idx ? (
                          <Check className="h-3 w-3 text-emerald-600" />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                        <span>{copiedIdx === idx ? 'Copied' : 'Copy'}</span>
                      </button>
                    </div>
                  </div>

                  {idx === messages.length - 1 ? (
                    <TypewriterMarkdown text={msg.content} />
                  ) : (
                    <div className="space-y-2.5">{renderMarkdownBlock(msg.content)}</div>
                  )}

                  {msg.sources?.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100">
                      <span className="text-[10px] font-semibold text-slate-400">Sources:</span>
                      {msg.sources.map((src, sIdx) => (
                        <a
                          key={sIdx}
                          href={src.url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[10px] font-medium text-indigo-700 hover:bg-indigo-50"
                        >
                          <span className="max-w-[180px] truncate">{src.title}</span>
                          <ExternalLink className="h-2.5 w-2.5 shrink-0" />
                        </a>
                      ))}
                    </div>
                  )}

                  {/* Quick Visual Compare & Follow-Up Chips */}
                  {(msg.suggestedCompareOptions?.length >= 2 || msg.followUpPrompts?.length > 0) && (
                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                      {msg.suggestedCompareOptions?.length >= 2 && (
                        <button
                          type="button"
                          onClick={() => onQuickCompare?.(msg.suggestedCompareOptions, msg.content)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                        >
                          <ArrowDownRight className="h-3.5 w-3.5" />
                          Compare Visually Below
                        </button>
                      )}

                      {msg.followUpPrompts?.map((fp, fIdx) => (
                        <button
                          key={fIdx}
                          type="button"
                          onClick={() => submitQuery(fp)}
                          className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50/70 px-2.5 py-1 text-[11px] font-medium text-indigo-700 hover:bg-indigo-100 cursor-pointer"
                        >
                          <MessageSquarePlus className="h-3 w-3 shrink-0" />
                          <span>{fp}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )
          )}

          {isSearching && (
            <div className="flex items-center gap-2 text-xs font-medium text-indigo-700 pl-2">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Searching knowledge sources & building answer...</span>
            </div>
          )}
        </div>
      )}

      {error && (
        <div className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</div>
      )}

      {/* Search / Prompt Bar */}
      <form onSubmit={handleFormSubmit} className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Ask anything or compare options (like Gemini / ChatGPT)..."
            className="w-full rounded-xl border border-slate-300 bg-slate-50/50 pl-10 pr-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>
        <button
          type="submit"
          disabled={isSearching || !query.trim()}
          className="nexora-btn-primary inline-flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-sm font-semibold disabled:opacity-50 cursor-pointer"
        >
          {isSearching ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          <span className="hidden sm:inline">Ask AI</span>
        </button>
      </form>
    </section>
  );
}

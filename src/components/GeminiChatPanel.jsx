import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowUp,
  BookOpen,
  Calculator,
  Check,
  ChevronDown,
  ChevronUp,
  Code2,
  Copy,
  ExternalLink,
  FlaskConical,
  Globe,
  Menu,
  MessageSquare,
  Pencil,
  Plus,
  RotateCcw,
  Square,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { api } from '../api.js';
import { SmartTextarea } from './SmartInputs.jsx';

const ACTIVE_SESSION_STORAGE_KEY = 'nexora_gemini_chat_session';

const GEMINI_SUGGESTIONS = [
  {
    icon: Code2,
    label: 'Software & Coding',
    prompt: 'Write an async retry helper in Node.js with exponential backoff',
    accent: 'text-cyan-400',
  },
  {
    icon: FlaskConical,
    label: 'Science & Health',
    prompt: 'What is CRISPR gene editing and how does it work?',
    accent: 'text-emerald-400',
  },
  {
    icon: Calculator,
    label: 'Finance & EMI',
    prompt: 'Calculate EMI for 10 lakh at 9% for 5 years',
    accent: 'text-amber-400',
  },
  {
    icon: BookOpen,
    label: 'Writing & Learning',
    prompt: 'Explain how Docker containers work in simple terms with an example',
    accent: 'text-blue-400',
  },
];

const FIELD_CHIPS = [
  { label: 'Coding', prompt: 'Explain React useEffect cleanup with an example' },
  { label: 'Science', prompt: 'What is quantum entanglement in simple terms?' },
  { label: 'Career', prompt: 'How should a CS graduate prepare for backend engineering interviews?' },
  { label: 'Finance', prompt: 'What is 15% of 80000?' },
  { label: 'Writing', prompt: 'Write a concise polite follow-up email after a job interview' },
];

function GeminiSparkleIcon({ className = 'w-5 h-5', spin = false }) {
  return (
    <svg
      viewBox="0 0 28 28"
      fill="none"
      aria-hidden="true"
      className={`${className} ${spin ? 'animate-spin' : ''}`}
    >
      <defs>
        <linearGradient id="nexoraGeminiGrad" x1="2" y1="2" x2="26" y2="26" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#34D399" />
          <stop offset="50%" stopColor="#2DD4BF" />
          <stop offset="100%" stopColor="#FBBF24" />
        </linearGradient>
      </defs>
      <path
        d="M14 2C14.7 8.4 19.6 13.3 26 14C19.6 14.7 14.7 19.6 14 26C13.3 19.6 8.4 14.7 2 14C8.4 13.3 13.3 8.4 14 2Z"
        fill="url(#nexoraGeminiGrad)"
      />
    </svg>
  );
}

function createSessionId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `gem-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `gem-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function getInitialSessionId() {
  try {
    const saved = window.localStorage.getItem(ACTIVE_SESSION_STORAGE_KEY);
    if (saved && saved.trim()) return saved.trim();
  } catch {
    // Ignore storage access errors
  }
  return 'default';
}

function formatRelativeTime(iso) {
  if (!iso) return '';
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return new Date(ts).toLocaleDateString();
}

function CodeBlock({ language, code }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div className="my-3 rounded-2xl border border-slate-700/70 bg-[#0b101b] overflow-hidden">
      <div className="flex items-center justify-between px-4 py-2 bg-[#121928] border-b border-slate-800 text-xs text-slate-400">
        <span className="font-mono lowercase">{language || 'code'}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 text-slate-300 hover:text-white transition-colors cursor-pointer"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      <pre className="p-4 overflow-x-auto text-xs sm:text-[13px] leading-relaxed font-mono text-slate-100">
        <code>{code}</code>
      </pre>
    </div>
  );
}

function renderInlineMarkdown(text, keyPrefix = 'in') {
  if (!text) return null;
  const parts = [];
  const regex = /(\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|`([^`]+)`|\*\*([^*]+)\*\*|\*([^*]+)\*)/g;
  let lastIndex = 0;
  let match;
  let idx = 0;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    if (match[2] && match[3]) {
      parts.push(
        <a
          key={`${keyPrefix}-a-${idx++}`}
          href={match[3]}
          target="_blank"
          rel="noopener noreferrer"
          className="text-blue-400 hover:text-blue-300 underline underline-offset-2 break-words"
        >
          {match[2]}
        </a>
      );
    } else if (match[4]) {
      parts.push(
        <code
          key={`${keyPrefix}-c-${idx++}`}
          className="px-1.5 py-0.5 rounded-md bg-slate-800/90 border border-slate-700/70 font-mono text-[0.88em] text-blue-200 break-words"
        >
          {match[4]}
        </code>
      );
    } else if (match[5]) {
      parts.push(
        <strong key={`${keyPrefix}-b-${idx++}`} className="font-semibold text-white">
          {match[5]}
        </strong>
      );
    } else if (match[6]) {
      parts.push(
        <em key={`${keyPrefix}-i-${idx++}`} className="italic text-slate-200">
          {match[6]}
        </em>
      );
    }
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }
  return parts;
}

function renderMarkdownBlocks(segment, segmentKey) {
  const lines = segment.split('\n');
  const elements = [];
  let i = 0;

  while (i < lines.length) {
    const trimmed = lines[i].trim();

    if (!trimmed) {
      i++;
      continue;
    }

    if (/^([-*_])\1{2,}$/.test(trimmed)) {
      elements.push(<hr key={`${segmentKey}-hr-${i}`} className="my-4 border-slate-800" />);
      i++;
      continue;
    }

    // Markdown table
    if (trimmed.startsWith('|') && i + 1 < lines.length && /^\s*\|[\s:-]+\|/.test(lines[i + 1])) {
      const parseRow = (line) =>
        line
          .trim()
          .replace(/^\|/, '')
          .replace(/\|$/, '')
          .split('|')
          .map((cell) => cell.trim());

      const headers = parseRow(trimmed);
      const rows = [];
      i += 2;
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        rows.push(parseRow(lines[i]));
        i++;
      }
      elements.push(
        <div
          key={`${segmentKey}-tbl-${i}`}
          className="my-3 overflow-x-auto rounded-2xl border border-slate-700/70 bg-[#111726]"
        >
          <table className="w-full text-left text-xs sm:text-sm border-collapse">
            <thead>
              <tr className="border-b border-slate-700/70 bg-[#172033]">
                {headers.map((h, hIdx) => (
                  <th key={hIdx} className="px-3.5 py-2.5 font-semibold text-slate-100 whitespace-nowrap">
                    {renderInlineMarkdown(h, `${segmentKey}-th-${i}-${hIdx}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {rows.map((row, rIdx) => (
                <tr key={rIdx} className="hover:bg-slate-800/30 transition-colors">
                  {headers.map((_, cIdx) => (
                    <td key={cIdx} className="px-3.5 py-2.5 text-slate-300 align-top">
                      {renderInlineMarkdown(row[cIdx] || '', `${segmentKey}-td-${i}-${rIdx}-${cIdx}`)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const cls =
        level === 1
          ? 'text-lg sm:text-xl font-semibold text-white mt-4 mb-2'
          : level === 2
          ? 'text-base sm:text-lg font-semibold text-white mt-3.5 mb-1.5'
          : 'text-sm sm:text-base font-semibold text-slate-100 mt-3 mb-1';
      elements.push(
        <div key={`${segmentKey}-h-${i}`} className={cls}>
          {renderInlineMarkdown(headingMatch[2], `${segmentKey}-hi-${i}`)}
        </div>
      );
      i++;
      continue;
    }

    if (trimmed.startsWith('>')) {
      const quoteLines = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i++;
      }
      elements.push(
        <blockquote
          key={`${segmentKey}-bq-${i}`}
          className="my-2.5 pl-3.5 border-l-2 border-blue-400/60 text-slate-300 text-sm italic space-y-1"
        >
          {quoteLines.map((q, qIdx) => (
            <p key={qIdx}>{renderInlineMarkdown(q, `${segmentKey}-bqi-${i}-${qIdx}`)}</p>
          ))}
        </blockquote>
      );
      continue;
    }

    if (/^[-*•]\s+/.test(trimmed)) {
      const items = [];
      while (i < lines.length && /^[-*•]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*•]\s+/, ''));
        i++;
      }
      elements.push(
        <ul key={`${segmentKey}-ul-${i}`} className="my-2 space-y-1.5 pl-5 list-disc text-slate-200 marker:text-blue-400">
          {items.map((item, itemIdx) => (
            <li key={itemIdx} className="leading-relaxed">
              {renderInlineMarkdown(item, `${segmentKey}-uli-${i}-${itemIdx}`)}
            </li>
          ))}
        </ul>
      );
      continue;
    }

    if (/^\d+\.\s+/.test(trimmed)) {
      const items = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ''));
        i++;
      }
      elements.push(
        <ol key={`${segmentKey}-ol-${i}`} className="my-2 space-y-1.5 pl-5 list-decimal text-slate-200 marker:text-blue-400">
          {items.map((item, itemIdx) => (
            <li key={itemIdx} className="leading-relaxed">
              {renderInlineMarkdown(item, `${segmentKey}-oli-${i}-${itemIdx}`)}
            </li>
          ))}
        </ol>
      );
      continue;
    }

    // Paragraph fallback (always consumes at least 1 line so streaming partial lines cannot loop)
    const paraLines = [];
    while (i < lines.length) {
      const t = lines[i].trim();
      if (
        !t ||
        (paraLines.length > 0 &&
          (/^#{1,4}\s+/.test(t) ||
            /^[-*•]\s+/.test(t) ||
            /^\d+\.\s+/.test(t) ||
            t.startsWith('>') ||
            t.startsWith('|') ||
            /^([-*_])\1{2,}$/.test(t)))
      ) {
        break;
      }
      paraLines.push(lines[i]);
      i++;
    }
    elements.push(
      <p key={`${segmentKey}-p-${i}`} className="my-2 leading-relaxed text-slate-200 break-words">
        {paraLines.map((line, lIdx) => (
          <React.Fragment key={lIdx}>
            {lIdx > 0 && <br />}
            {renderInlineMarkdown(line, `${segmentKey}-pi-${i}-${lIdx}`)}
          </React.Fragment>
        ))}
      </p>
    );
  }

  return elements;
}

function renderRichMarkdown(text) {
  if (!text) return null;
  const normalized = String(text).replace(/\r\n/g, '\n');
  const blocks = [];
  const fenceRegex = /```([a-zA-Z0-9_+-]*)\n([\s\S]*?)```/g;
  let lastIndex = 0;
  let match;
  let idx = 0;

  while ((match = fenceRegex.exec(normalized)) !== null) {
    if (match.index > lastIndex) {
      blocks.push({ type: 'markdown', content: normalized.slice(lastIndex, match.index), key: `md-${idx++}` });
    }
    blocks.push({
      type: 'code',
      language: match[1] || '',
      content: match[2].replace(/\n$/, ''),
      key: `code-${idx++}`,
    });
    lastIndex = fenceRegex.lastIndex;
  }

  if (lastIndex < normalized.length) {
    const tail = normalized.slice(lastIndex);
    const unclosedFence = tail.match(/^([\s\S]*?)```([a-zA-Z0-9_+-]*)\n([\s\S]*)$/);
    if (unclosedFence) {
      if (unclosedFence[1]) {
        blocks.push({ type: 'markdown', content: unclosedFence[1], key: `md-${idx++}` });
      }
      blocks.push({
        type: 'code',
        language: unclosedFence[2] || '',
        content: unclosedFence[3],
        key: `code-stream-${idx++}`,
      });
    } else {
      blocks.push({ type: 'markdown', content: tail, key: `md-${idx++}` });
    }
  }

  return blocks.map((block) =>
    block.type === 'code' ? (
      <CodeBlock key={block.key} language={block.language} code={block.content} />
    ) : (
      <React.Fragment key={block.key}>
        {renderMarkdownBlocks(block.content, block.key)}
      </React.Fragment>
    )
  );
}

function mapStoredMessage(m) {
  const meta = m.meta && typeof m.meta === 'object' ? m.meta : {};
  return {
    id: m.id,
    role: m.role,
    content: m.content || '',
    engine: m.engine || null,
    geminiConnected: Boolean(meta.geminiConnected),
    sources: Array.isArray(m.sources) ? m.sources : [],
    citations: Array.isArray(meta.citations) ? meta.citations : [],
    limitations: Array.isArray(meta.limitations) ? meta.limitations : [],
    followUpPrompts: Array.isArray(meta.followUpPrompts) ? meta.followUpPrompts : [],
    createdAt: m.createdAt,
  };
}

export function GeminiChatPanel({ aiSettings, healthInfo }) {
  const [sessionId, setSessionId] = useState(getInitialSessionId);
  const [sessions, setSessions] = useState([]);
  const [messages, setMessages] = useState([]);
  const [query, setQuery] = useState('');
  const [selectedModel, setSelectedModel] = useState(
    () => (aiSettings?.model && aiSettings.model.startsWith('gemini') ? aiSettings.model : 'gemini-2.5-flash')
  );
  const [enableWebResearch, setEnableWebResearch] = useState(true);
  const [isStreaming, setIsStreaming] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );
  const [copiedId, setCopiedId] = useState(null);
  const [speakingId, setSpeakingId] = useState(null);
  const [feedbackById, setFeedbackById] = useState({});
  const [editingMsgId, setEditingMsgId] = useState(null);
  const [editDraft, setEditDraft] = useState('');
  const [statusTipOpen, setStatusTipOpen] = useState(false);
  const [expandedSources, setExpandedSources] = useState({});
  const [historyLoading, setHistoryLoading] = useState(false);

  const abortRef = useRef(null);
  const threadEndRef = useRef(null);
  const textareaRef = useRef(null);
  const skipNextLoadRef = useRef(false);

  const geminiLinked = Boolean(healthInfo?.configuredProviders?.gemini);

  const stopSpeaking = useCallback(() => {
    try {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    } catch {}
    setSpeakingId(null);
  }, []);

  useEffect(() => () => stopSpeaking(), [stopSpeaking]);

  const persistActiveSessionId = useCallback((id) => {
    try {
      window.localStorage.setItem(ACTIVE_SESSION_STORAGE_KEY, id);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const refreshSessions = useCallback(async () => {
    try {
      const res = await api.listChatSessions();
      if (Array.isArray(res?.sessions)) {
        setSessions(res.sessions);
      }
    } catch {
      // Non-fatal
    }
  }, []);

  const loadSessionMessages = useCallback(async (targetId) => {
    setHistoryLoading(true);
    try {
      const res = await api.listChats(targetId);
      const loaded = Array.isArray(res?.messages) ? res.messages.map(mapStoredMessage) : [];
      setMessages(loaded);
    } catch {
      setMessages([]);
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshSessions();
  }, [refreshSessions]);

  useEffect(() => {
    persistActiveSessionId(sessionId);
    if (skipNextLoadRef.current) {
      skipNextLoadRef.current = false;
      return;
    }
    loadSessionMessages(sessionId);
  }, [sessionId, loadSessionMessages, persistActiveSessionId]);

  useEffect(() => {
    if (threadEndRef.current) {
      threadEndRef.current.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [messages.length, isStreaming]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 150)}px`;
  }, [query]);

  const stopStreaming = useCallback(() => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    setIsStreaming(false);
    setMessages((prev) =>
      prev.map((m) => (m.isStreaming ? { ...m, isStreaming: false, status: '' } : m))
    );
  }, []);

  const handleNewChat = useCallback(() => {
    stopStreaming();
    const freshId = createSessionId();
    skipNextLoadRef.current = true;
    setMessages([]);
    setExpandedSources({});
    setSessionId(freshId);
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      setSidebarOpen(false);
    }
    setTimeout(() => textareaRef.current?.focus(), 30);
  }, [stopStreaming]);

  const handleSelectSession = useCallback(
    (targetId) => {
      if (!targetId || targetId === sessionId) {
        if (typeof window !== 'undefined' && window.innerWidth < 768) {
          setSidebarOpen(false);
        }
        return;
      }
      stopStreaming();
      setExpandedSources({});
      setSessionId(targetId);
      if (typeof window !== 'undefined' && window.innerWidth < 768) {
        setSidebarOpen(false);
      }
    },
    [sessionId, stopStreaming]
  );

  const handleDeleteSession = useCallback(
    async (e, targetId) => {
      e.stopPropagation();
      try {
        await api.deleteChatSession(targetId);
        setSessions((prev) => prev.filter((s) => s.id !== targetId));
        if (targetId === sessionId) {
          handleNewChat();
        }
      } catch {
        // Ignore error
      }
    },
    [sessionId, handleNewChat]
  );

  const handleClearCurrentChat = useCallback(async () => {
    stopStreaming();
    try {
      await api.clearChats(sessionId);
      setMessages([]);
      refreshSessions();
    } catch {
      // Ignore error
    }
  }, [sessionId, stopStreaming, refreshSessions]);

  const handleCopyMessage = async (id, text) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  const toggleSources = (id) => {
    setExpandedSources((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleToggleSpeak = (id, markdownText) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (speakingId === id) {
      stopSpeaking();
      return;
    }
    stopSpeaking();
    try {
      const plain = String(markdownText || '')
        .replace(/```[\s\S]*?```/g, ' Code snippet omitted. ')
        .replace(/[#*_`>|]/g, ' ')
        .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 1200);
      if (!plain) return;
      const utter = new SpeechSynthesisUtterance(plain);
      utter.onend = () => setSpeakingId((curr) => (curr === id ? null : curr));
      utter.onerror = () => setSpeakingId((curr) => (curr === id ? null : curr));
      setSpeakingId(id);
      window.speechSynthesis.speak(utter);
    } catch {
      setSpeakingId(null);
    }
  };

  const submitQuery = useCallback(
    async (rawText, opts = {}) => {
      const cleanQuery = String(rawText ?? query).trim();
      if (!cleanQuery || isStreaming) return;

      const baseHistory = Array.isArray(opts.historyOverride)
        ? opts.historyOverride
        : messages.filter((m) => !m.isStreaming && m.content);

      const userMsg = {
        id: `u-${Date.now()}`,
        role: 'user',
        content: cleanQuery,
        createdAt: new Date().toISOString(),
      };
      const assistantMsgId = `g-${Date.now() + 1}`;
      const assistantPlaceholder = {
        id: assistantMsgId,
        role: 'assistant',
        content: '',
        status: geminiLinked ? 'Asking Google Gemini...' : 'Searching verified evidence...',
        isStreaming: true,
        sources: [],
        citations: [],
        limitations: [],
        suggestedCompareOptions: [],
        followUpPrompts: [],
        createdAt: new Date().toISOString(),
      };

      setMessages((prev) => [...baseHistory, userMsg, assistantPlaceholder]);
      if (!opts.keepInput) setQuery('');
      setIsStreaming(true);

      const controller = new AbortController();
      abortRef.current = controller;

      const payload = {
        query: cleanQuery,
        history: baseHistory.slice(-12).map((m) => ({ role: m.role, content: m.content })),
        enableWebResearch,
        model: selectedModel,
        sessionId,
        saveToHistory: true,
      };

      let receivedDone = false;

      try {
        const res = await fetch('/api/chat/stream', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
          signal: controller.signal,
        });

        if (!res.ok || !res.body) {
          throw new Error(`Stream unavailable (${res.status})`);
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        const applyDone = (data) => {
          receivedDone = true;
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantMsgId
                ? {
                    ...m,
                    content: data.reply || m.content || '',
                    engine: data.engine || m.engine,
                    geminiConnected: Boolean(data.geminiConnected),
                    sources: Array.isArray(data.sources) ? data.sources : [],
                    citations: Array.isArray(data.citations) ? data.citations : [],
                    limitations: Array.isArray(data.limitations) ? data.limitations : [],
                    followUpPrompts: Array.isArray(data.followUpPrompts) ? data.followUpPrompts : [],
                    status: '',
                    isStreaming: false,
                  }
                : m
            )
          );
          if (data.sessionId && data.sessionId !== sessionId) {
            skipNextLoadRef.current = true;
            setSessionId(data.sessionId);
          }
          refreshSessions();
        };

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, '\n');

          let boundary;
          while ((boundary = buffer.indexOf('\n\n')) !== -1) {
            const rawEvent = buffer.slice(0, boundary);
            buffer = buffer.slice(boundary + 2);

            let eventType = 'message';
            const dataLines = [];
            for (const line of rawEvent.split('\n')) {
              if (line.startsWith('event:')) eventType = line.slice(6).trim();
              else if (line.startsWith('data:')) dataLines.push(line.slice(5).trim());
            }
            if (dataLines.length === 0) continue;

            let parsed;
            try {
              parsed = JSON.parse(dataLines.join('\n'));
            } catch {
              continue;
            }

            if (eventType === 'status') {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantMsgId ? { ...m, status: parsed.message || 'Thinking...' } : m
                )
              );
            } else if (eventType === 'token') {
              const delta = parsed.delta || '';
              if (delta) {
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === assistantMsgId
                      ? { ...m, content: (m.content || '') + delta, status: '' }
                      : m
                  )
                );
              }
            } else if (eventType === 'done') {
              applyDone(parsed);
            } else if (eventType === 'error') {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantMsgId
                    ? {
                        ...m,
                        error: parsed.error || 'Gemini failed to respond.',
                        content: m.content || 'Unable to generate a response right now.',
                        isStreaming: false,
                        status: '',
                      }
                    : m
                )
              );
            }
          }
        }

        if (!receivedDone) {
          setMessages((prev) =>
            prev.map((m) => (m.id === assistantMsgId ? { ...m, isStreaming: false, status: '' } : m))
          );
          refreshSessions();
        }
      } catch (err) {
        if (err?.name === 'AbortError') {
          setMessages((prev) =>
            prev.map((m) => (m.id === assistantMsgId ? { ...m, isStreaming: false, status: '' } : m))
          );
        } else {
          try {
            const fallback = await api.chat(payload);
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantMsgId
                  ? {
                      ...m,
                      content: fallback.reply || 'No response received.',
                      engine: fallback.engine || null,
                      geminiConnected: Boolean(fallback.geminiConnected),
                      sources: Array.isArray(fallback.sources) ? fallback.sources : [],
                      citations: Array.isArray(fallback.citations) ? fallback.citations : [],
                      limitations: Array.isArray(fallback.limitations) ? fallback.limitations : [],
                      followUpPrompts: Array.isArray(fallback.followUpPrompts)
                        ? fallback.followUpPrompts
                        : [],
                      status: '',
                      isStreaming: false,
                    }
                  : m
              )
            );
            refreshSessions();
          } catch (fallbackErr) {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantMsgId
                  ? {
                      ...m,
                      error: fallbackErr?.message || 'Network or server error.',
                      content: m.content || 'Unable to reach Nexora Gemini service.',
                      status: '',
                      isStreaming: false,
                    }
                  : m
              )
            );
          }
        }
      } finally {
        if (abortRef.current === controller) abortRef.current = null;
        setIsStreaming(false);
      }
    },
    [query, isStreaming, messages, geminiLinked, enableWebResearch, selectedModel, sessionId, refreshSessions]
  );

  const handleRegenerateAt = (assistantIndex) => {
    if (isStreaming) return;
    let precedingUser = null;
    let cutIndex = assistantIndex;
    for (let idx = assistantIndex - 1; idx >= 0; idx--) {
      if (messages[idx]?.role === 'user') {
        precedingUser = messages[idx];
        cutIndex = idx;
        break;
      }
    }
    if (!precedingUser) return;
    submitQuery(precedingUser.content, { historyOverride: messages.slice(0, cutIndex), keepInput: true });
  };

  const handleFormSubmit = (e) => {
    e.preventDefault();
    submitQuery(query);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      submitQuery(query);
    }
  };

  return (
    <section id="gemini-chat-section" className="no-print w-full">
      <div className="relative flex h-[620px] sm:h-[670px] max-h-[82vh] w-full rounded-3xl border border-slate-800/90 bg-[#0d1320] shadow-2xl overflow-hidden">
        {/* Mobile Drawer Backdrop */}
        {sidebarOpen && (
          <div
            onClick={() => setSidebarOpen(false)}
            className="fixed md:hidden inset-0 z-20 bg-black/60 backdrop-blur-[1px]"
            aria-hidden="true"
          />
        )}

        {/* Gemini Left Drawer */}
        <aside
          aria-label="Gemini chat history"
          className={`${
            sidebarOpen
              ? 'translate-x-0 w-64 border-r border-slate-800/80'
              : '-translate-x-full w-0 border-r-0 md:translate-x-0'
          } absolute md:relative inset-y-0 left-0 z-30 flex flex-col bg-[#0a0f1a] transition-all duration-200 overflow-hidden shrink-0`}
        >
          <div className="p-3.5 border-b border-slate-800/70">
            <button
              type="button"
              onClick={handleNewChat}
              className="w-full inline-flex items-center justify-center gap-2 rounded-full border border-slate-700/80 bg-[#151c2d] hover:bg-[#1c253b] px-4 py-2 text-xs font-medium text-slate-100 transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4 text-blue-400" />
              <span>New chat</span>
            </button>
          </div>

          <div className="flex-1 overflow-y-auto px-2.5 py-3 space-y-1">
            <div className="px-2 pb-1 text-[11px] font-medium uppercase tracking-wider text-slate-500">
              Recent
            </div>
            {sessions.length === 0 ? (
              <p className="px-2.5 py-3 text-xs text-slate-500">
                Your Gemini conversations appear here.
              </p>
            ) : (
              sessions.map((s) => {
                const isActive = s.id === sessionId;
                return (
                  <div
                    key={s.id}
                    onClick={() => handleSelectSession(s.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleSelectSession(s.id);
                      }
                    }}
                    className={`group flex items-center gap-2 rounded-full px-3 py-2 text-left transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-blue-500/15 text-blue-100 border border-blue-500/30'
                        : 'text-slate-300 hover:bg-slate-900 hover:text-white border border-transparent'
                    }`}
                  >
                    <MessageSquare className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs font-medium">{s.title || 'New chat'}</div>
                      <div className="text-[10px] text-slate-500 truncate">
                        {formatRelativeTime(s.updatedAt)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => handleDeleteSession(e, s.id)}
                      aria-label={`Delete chat ${s.title || 'session'}`}
                      className="opacity-70 md:opacity-0 md:group-hover:opacity-100 p-1 rounded-full text-slate-400 hover:text-rose-400 hover:bg-slate-800 transition-all cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </aside>

        {/* Main Gemini Surface */}
        <div className="flex-1 flex flex-col min-w-0 bg-[#0d1320]">
          {/* Gemini Top Bar */}
          <div className="flex items-center justify-between gap-2 px-3 sm:px-5 py-2.5 border-b border-slate-800/70 bg-[#0d1320]/95 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => setSidebarOpen((v) => !v)}
                aria-label={sidebarOpen ? 'Close chat history' : 'Open chat history'}
                className="p-2 rounded-full text-slate-400 hover:text-white hover:bg-slate-800/80 transition-colors cursor-pointer"
              >
                <Menu className="w-4 h-4" />
              </button>

              <div className="flex items-center gap-2 min-w-0">
                <GeminiSparkleIcon className="w-5 h-5 shrink-0" />
                <span className="text-sm font-semibold text-white tracking-tight">Gemini</span>
                <select
                  aria-label="Gemini chat model"
                  value={selectedModel}
                  onChange={(e) => setSelectedModel(e.target.value)}
                  className="rounded-full border border-slate-700/80 bg-[#151c2d] px-2.5 py-1 text-[11px] font-medium text-blue-200 focus:outline-none focus:border-blue-400 cursor-pointer"
                >
                  <option value="gemini-2.5-flash">2.5 Flash</option>
                  <option value="gemini-2.0-flash">2.0 Flash</option>
                </select>
              </div>

              <button
                type="button"
                onClick={() => !geminiLinked && setStatusTipOpen((v) => !v)}
                className={`hidden sm:inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium border ${
                  geminiLinked
                    ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                    : 'border-amber-500/35 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20 cursor-pointer'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    geminiLinked ? 'bg-emerald-400' : 'bg-amber-400'
                  }`}
                />
                {geminiLinked ? 'Gemini Linked' : 'Evidence Mode'}
              </button>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleNewChat}
                className="inline-flex items-center gap-1 rounded-full border border-slate-700/80 bg-[#151c2d] hover:bg-[#1c253b] px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 text-blue-400" />
                <span className="hidden sm:inline">New chat</span>
              </button>
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={handleClearCurrentChat}
                  aria-label="Clear current chat"
                  className="inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 text-xs text-slate-400 hover:text-rose-300 hover:bg-slate-800/80 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {statusTipOpen && !geminiLinked && (
            <div className="px-4 py-2 bg-amber-500/10 border-b border-amber-500/25 flex items-center justify-between gap-3 text-xs text-amber-200">
              <span>
                Currently running on <strong>Evidence Mode</strong> (Math/EMI, Spec DB, Wikipedia, OpenAlex, PubMed &amp; StackOverflow). Set <code>GEMINI_API_KEY</code> on the server / Render env for full open-ended Google Gemini AI.
              </span>
              <button
                type="button"
                onClick={() => setStatusTipOpen(false)}
                className="shrink-0 text-amber-300 hover:text-white underline cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* Scrollable Thread */}
          <div className="flex-1 overflow-y-auto px-3 sm:px-6 py-5">
            {historyLoading ? (
              <div className="h-full flex items-center justify-center text-sm text-slate-400">
                Loading Gemini chat...
              </div>
            ) : messages.length === 0 ? (
              <div className="h-full max-w-2xl mx-auto flex flex-col items-center justify-center text-center py-6">
                <div className="mb-4 p-3 rounded-3xl bg-gradient-to-br from-emerald-500/15 via-teal-500/15 to-amber-500/15 border border-teal-400/25">
                  <GeminiSparkleIcon className="w-8 h-8" />
                </div>
                <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight bg-gradient-to-r from-emerald-300 via-teal-300 to-amber-300 bg-clip-text text-transparent mb-2">
                  Hello, I&apos;m Nexora Gemini
                </h2>
                <p className="text-xs sm:text-sm text-slate-400 max-w-md mb-7 leading-relaxed">
                  Linked with Google Gemini &amp; Search Grounding for coding, science, writing, finance/EMI math, and everyday questions across every field.
                </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full text-left">
                  {GEMINI_SUGGESTIONS.map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.label}
                        type="button"
                        onClick={() => submitQuery(item.prompt)}
                        className="group rounded-2xl border border-slate-800/90 bg-[#131a2b] hover:bg-[#1a2238] hover:border-blue-500/35 px-4 py-3 transition-all cursor-pointer"
                      >
                        <div className="flex items-center gap-2 text-xs font-medium text-slate-200 mb-1">
                          <Icon className={`w-3.5 h-3.5 ${item.accent}`} />
                          <span>{item.label}</span>
                        </div>
                        <div className="text-xs text-slate-400 line-clamp-2 leading-relaxed">
                          {item.prompt}
                        </div>
                      </button>
                    );
                  })}
                </div>
                <div className="flex flex-wrap items-center justify-center gap-1.5 mt-4">
                  {FIELD_CHIPS.map((chip) => (
                    <button
                      key={chip.label}
                      type="button"
                      onClick={() => submitQuery(chip.prompt)}
                      className="rounded-full border border-slate-800 bg-[#121827] hover:bg-slate-800 hover:border-blue-500/40 px-3 py-1 text-[11px] text-slate-300 transition-colors cursor-pointer"
                    >
                      {chip.label}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="max-w-3xl mx-auto space-y-6">
                {messages.map((msg, index) => {
                  const isUser = msg.role === 'user';
                  const isLastAssistant = !isUser && index === messages.length - 1;
                  const totalSources = (msg.sources?.length || 0) + (msg.citations?.length || 0);
                  const sourcesOpen = Boolean(expandedSources[msg.id]);

                  if (isUser) {
                    const isEditing = editingMsgId === msg.id;
                    return (
                      <div key={msg.id} className="group flex justify-end items-start gap-2">
                        {!isEditing && !isStreaming && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingMsgId(msg.id);
                              setEditDraft(msg.content);
                            }}
                            aria-label="Edit prompt"
                            className="opacity-0 group-hover:opacity-100 focus:opacity-100 p-1.5 mt-1.5 rounded-full text-slate-500 hover:text-slate-200 hover:bg-slate-800 transition-all cursor-pointer shrink-0"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {isEditing ? (
                          <div className="w-full max-w-[90%] sm:max-w-[80%] rounded-2xl border border-blue-500/50 bg-[#182136] p-3 space-y-2">
                            <textarea
                              rows={2}
                              value={editDraft}
                              onChange={(e) => setEditDraft(e.target.value)}
                              className="w-full resize-none bg-transparent text-sm text-slate-100 focus:outline-none"
                            />
                            <div className="flex justify-end gap-2 text-xs">
                              <button
                                type="button"
                                onClick={() => setEditingMsgId(null)}
                                className="rounded-full px-3 py-1 text-slate-300 hover:bg-slate-800 cursor-pointer"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  const nextText = editDraft.trim();
                                  setEditingMsgId(null);
                                  if (nextText) {
                                    submitQuery(nextText, {
                                      historyOverride: messages.slice(0, index),
                                      keepInput: true,
                                    });
                                  }
                                }}
                                className="rounded-full bg-blue-500 hover:bg-blue-400 text-white px-3 py-1 font-medium cursor-pointer"
                              >
                                Update
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="max-w-[88%] sm:max-w-[78%] rounded-3xl rounded-br-md bg-[#1e273d] border border-slate-700/60 px-4 py-2.5 text-sm sm:text-[15px] text-slate-100 leading-relaxed whitespace-pre-wrap break-words shadow-sm">
                            {msg.content}
                          </div>
                        )}
                      </div>
                    );
                  }

                  return (
                    <div key={msg.id} className="flex items-start gap-3 sm:gap-4">
                      <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full shrink-0 flex items-center justify-center bg-[#151c2d] border border-blue-500/25 mt-0.5">
                        <GeminiSparkleIcon className="w-4 h-4" spin={Boolean(msg.isStreaming && !msg.content)} />
                      </div>

                      <div className="min-w-0 flex-1 text-sm sm:text-[15px]">
                        {msg.isStreaming && !msg.content ? (
                          <div className="inline-flex items-center gap-2 py-1 text-xs sm:text-sm text-blue-300/90">
                            <span>{msg.status || 'Thinking...'}</span>
                          </div>
                        ) : (
                          <div className="space-y-1">
                            {renderRichMarkdown(msg.content)}
                            {msg.isStreaming && (
                              <span
                                className="inline-block w-2 h-4 ml-1 align-middle bg-blue-400 animate-pulse rounded-xs"
                                aria-hidden="true"
                              />
                            )}
                          </div>
                        )}

                        {msg.error && (
                          <div className="mt-2 inline-flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs text-rose-300">
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                            <span>{msg.error}</span>
                          </div>
                        )}

                        {!msg.isStreaming && (
                          <div className="mt-3 space-y-2.5">
                            {msg.limitations?.length > 0 && (
                              <div className="rounded-xl border border-amber-500/25 bg-amber-500/5 px-3 py-2 text-xs text-amber-200/90 space-y-1">
                                <div className="font-medium text-amber-300">Accuracy &amp; Source Notes</div>
                                {msg.limitations.map((lim, lIdx) => (
                                  <div key={lIdx}>• {lim}</div>
                                ))}
                              </div>
                            )}

                            <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-400">
                              <button
                                type="button"
                                onClick={() => handleCopyMessage(msg.id, msg.content)}
                                aria-label="Copy response"
                                className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 hover:bg-slate-800/90 hover:text-slate-100 transition-colors cursor-pointer"
                              >
                                {copiedId === msg.id ? (
                                  <>
                                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                                    <span className="text-emerald-300">Copied</span>
                                  </>
                                ) : (
                                  <>
                                    <Copy className="w-3.5 h-3.5" />
                                    <span>Copy</span>
                                  </>
                                )}
                              </button>

                              <button
                                type="button"
                                onClick={() => handleRegenerateAt(index)}
                                aria-label="Regenerate response"
                                className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 hover:bg-slate-800/90 hover:text-slate-100 transition-colors cursor-pointer"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                                <span>Regenerate</span>
                              </button>

                              {typeof window !== 'undefined' && 'speechSynthesis' in window && (
                                <button
                                  type="button"
                                  onClick={() => handleToggleSpeak(msg.id, msg.content)}
                                  aria-label={speakingId === msg.id ? 'Stop listening' : 'Listen to response'}
                                  className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 hover:bg-slate-800/90 hover:text-slate-100 transition-colors cursor-pointer"
                                >
                                  {speakingId === msg.id ? (
                                    <>
                                      <VolumeX className="w-3.5 h-3.5 text-blue-400" />
                                      <span className="text-blue-300">Stop</span>
                                    </>
                                  ) : (
                                    <>
                                      <Volume2 className="w-3.5 h-3.5" />
                                      <span className="hidden sm:inline">Listen</span>
                                    </>
                                  )}
                                </button>
                              )}

                              <div className="inline-flex items-center gap-0.5">
                                <button
                                  type="button"
                                  aria-label="Helpful response"
                                  onClick={() =>
                                    setFeedbackById((p) => ({
                                      ...p,
                                      [msg.id]: p[msg.id] === 'up' ? null : 'up',
                                    }))
                                  }
                                  className={`p-1.5 rounded-full transition-colors cursor-pointer ${
                                    feedbackById[msg.id] === 'up'
                                      ? 'text-emerald-400 bg-emerald-500/15'
                                      : 'hover:bg-slate-800/90 hover:text-slate-200'
                                  }`}
                                >
                                  <ThumbsUp className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  aria-label="Not helpful response"
                                  onClick={() =>
                                    setFeedbackById((p) => ({
                                      ...p,
                                      [msg.id]: p[msg.id] === 'down' ? null : 'down',
                                    }))
                                  }
                                  className={`p-1.5 rounded-full transition-colors cursor-pointer ${
                                    feedbackById[msg.id] === 'down'
                                      ? 'text-rose-400 bg-rose-500/15'
                                      : 'hover:bg-slate-800/90 hover:text-slate-200'
                                  }`}
                                >
                                  <ThumbsDown className="w-3.5 h-3.5" />
                                </button>
                              </div>

                              {totalSources > 0 && (
                                <button
                                  type="button"
                                  onClick={() => toggleSources(msg.id)}
                                  className="inline-flex items-center gap-1.5 rounded-full border border-slate-700/80 bg-[#151c2d] hover:bg-slate-800 px-3 py-1 text-blue-200 transition-colors cursor-pointer"
                                >
                                  <Globe className="w-3.5 h-3.5 text-blue-400" />
                                  <span>Sources ({totalSources})</span>
                                  {sourcesOpen ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                                </button>
                              )}

                              {msg.engine && (
                                <span className="ml-auto text-[11px] text-slate-500 hidden sm:inline">
                                  {msg.engine}
                                </span>
                              )}
                            </div>

                            {sourcesOpen && totalSources > 0 && (
                              <div className="rounded-2xl border border-slate-800 bg-[#121827] p-3.5 space-y-2 text-xs">
                                {[...(msg.sources || []), ...(msg.citations || [])].map((src, sIdx) => {
                                  const url = src.url || src.link;
                                  const title = src.title || src.label || src.name || url || `Source ${sIdx + 1}`;
                                  return (
                                    <div
                                      key={sIdx}
                                      className="flex items-start justify-between gap-2 pb-2 last:pb-0 border-b last:border-b-0 border-slate-800/80"
                                    >
                                      <div className="min-w-0">
                                        {url ? (
                                          <a
                                            href={url}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="inline-flex items-center gap-1 font-medium text-blue-300 hover:text-blue-200 break-words"
                                          >
                                            <span>{title}</span>
                                            <ExternalLink className="w-3 h-3 shrink-0" />
                                          </a>
                                        ) : (
                                          <div className="font-medium text-slate-200">{title}</div>
                                        )}
                                        {(src.snippet || src.authors) && (
                                          <p className="text-slate-400 mt-0.5 line-clamp-2">
                                            {src.snippet || src.authors}
                                          </p>
                                        )}
                                      </div>
                                      {src.sourceType && (
                                        <span className="shrink-0 rounded-full bg-slate-800 px-2 py-0.5 text-[10px] text-slate-300">
                                          {src.sourceType}
                                        </span>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            )}

                            {isLastAssistant && msg.followUpPrompts?.length > 0 && (
                              <div className="flex flex-wrap gap-1.5 pt-1">
                                {msg.followUpPrompts.map((fp, fIdx) => (
                                  <button
                                    key={fIdx}
                                    type="button"
                                    onClick={() => submitQuery(fp)}
                                    className="rounded-full border border-slate-700/80 bg-[#141b2c] hover:bg-slate-800 hover:border-blue-500/40 px-3 py-1 text-xs text-slate-300 transition-colors cursor-pointer text-left"
                                  >
                                    {fp}
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
                <div ref={threadEndRef} />
              </div>
            )}
          </div>

          {/* Authentic Gemini Floating Pill Composer */}
          <div className="shrink-0 px-3 sm:px-6 pb-4 pt-2 bg-gradient-to-t from-[#0d1320] via-[#0d1320] to-transparent">
            <form
              onSubmit={handleFormSubmit}
              className="max-w-3xl mx-auto rounded-3xl border border-slate-700/80 bg-[#151c2d] focus-within:border-blue-400/70 shadow-xl px-4 py-2.5 transition-colors"
            >
              <SmartTextarea
                ref={textareaRef}
                rows={1}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Ask Gemini anything..."
                aria-label="Ask Gemini"
                className="w-full resize-none bg-transparent text-sm sm:text-[15px] text-slate-100 placeholder:text-slate-400 focus:outline-none max-h-40 leading-relaxed"
              />

              <div className="flex items-center justify-between gap-2 pt-2 mt-1 border-t border-slate-800/70">
                <div className="flex items-center gap-2 min-w-0">
                  <button
                    type="button"
                    aria-pressed={enableWebResearch}
                    onClick={() => setEnableWebResearch((v) => !v)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium border transition-colors cursor-pointer ${
                      enableWebResearch
                        ? 'border-blue-400/45 bg-blue-500/15 text-blue-200'
                        : 'border-slate-700 bg-slate-800/70 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <Globe className="w-3.5 h-3.5" />
                    <span>Google Search {enableWebResearch ? 'On' : 'Off'}</span>
                  </button>
                  <span className="hidden sm:inline text-[11px] text-slate-500 truncate">
                    Enter to send · Shift+Enter for newline
                  </span>
                </div>

                {isStreaming ? (
                  <button
                    type="button"
                    onClick={stopStreaming}
                    aria-label="Stop generating"
                    className="w-8 h-8 rounded-full bg-slate-100 hover:bg-white text-slate-900 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                  >
                    <Square className="w-3.5 h-3.5 fill-current" />
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={!query.trim()}
                    aria-label="Send message"
                    className="w-8 h-8 rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 disabled:from-slate-800 disabled:to-slate-800 disabled:text-slate-500 text-slate-950 flex items-center justify-center transition-all cursor-pointer disabled:cursor-not-allowed shrink-0"
                  >
                    <ArrowUp className="w-4 h-4 stroke-[2.5]" />
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>
      </div>
    </section>
  );
}

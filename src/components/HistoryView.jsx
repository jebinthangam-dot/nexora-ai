import React, { useState, useEffect } from 'react';
import { History, Search, Trash2, ArrowUpRight, Trophy, RefreshCw } from 'lucide-react';
import { api } from '../api.js';
import { SmartInput } from './SmartInputs.jsx';

export function HistoryView({ onLoadDecision }) {
  const [items, setItems] = useState([]);
  const [search, setSearch] = useState('');
  const [domain, setDomain] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchHistory = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await api.listHistory({ search, domain });
      setItems(data.items || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHistory();
  }, [domain]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchHistory();
  };

  const handleDelete = async (id, e) => {
    e.stopPropagation();
    try {
      await api.deleteHistoryItem(id);
      setItems((prev) => prev.filter((item) => item.id !== id));
    } catch (err) {
      setError(err.message);
    }
  };

  const handleOpen = async (id) => {
    try {
      const full = await api.getHistoryItem(id);
      onLoadDecision(full);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <div className="nexora-panel rounded-2xl p-4 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-100 flex items-center gap-2">
              <History className="h-5 w-5 text-cyan-400" />
              <span>Decision History Repository</span>
            </h2>
            <p className="text-xs sm:text-sm text-slate-400">
              Review, reload, re-weight, or manage saved comparative analyses in SQLite.
            </p>
          </div>
          <button
            type="button"
            onClick={fetchHistory}
            className="inline-flex min-h-[38px] items-center gap-1.5 self-start rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-800 cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
        </div>

        {/* Search & Filter */}
        <form onSubmit={handleSearchSubmit} className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400 pointer-events-none" />
            <SmartInput
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search past decisions, options, or recommendations..."
              className="w-full min-h-[42px] rounded-xl border border-slate-700 bg-slate-950 pl-9 pr-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
            />
          </div>
          <select
            value={domain}
            onChange={(e) => setDomain(e.target.value)}
            className="min-h-[42px] rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-200 focus:border-cyan-400 focus:outline-none"
          >
            <option value="all">All Categories</option>
            <option value="smartphone">Smartphones</option>
            <option value="laptop">Laptops</option>
            <option value="vehicle">Cars</option>
            <option value="transportation">Transportation &amp; Two-Wheelers</option>
            <option value="education">Education &amp; Degrees</option>
            <option value="career">Career &amp; Job Decisions</option>
            <option value="healthcare">Healthcare &amp; Medical</option>
            <option value="insurance">Insurance Policies</option>
            <option value="finance">Financial Products</option>
            <option value="cloud">Cloud &amp; Software</option>
            <option value="productivity">AI Tools &amp; Productivity</option>
            <option value="audio">Audio &amp; Headphones</option>
            <option value="general">General</option>
          </select>
          <button
            type="submit"
            className="nexora-btn-primary min-h-[42px] rounded-xl px-4 py-2 text-sm font-semibold cursor-pointer"
          >
            Search
          </button>
        </form>

        {error && (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
            {error}
          </div>
        )}

        {loading ? (
          <div className="py-12 text-center text-sm text-slate-400">Loading saved decisions...</div>
        ) : items.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-400">
            No saved decisions matched your query. Run a new comparison to store one!
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {items.map((item) => (
              <div
                key={item.id}
                onClick={() => handleOpen(item.id)}
                className="group cursor-pointer rounded-xl border border-slate-800 bg-slate-950/75 p-4 transition hover:border-cyan-500/50 hover:bg-slate-900"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <span className="inline-block rounded-full border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-300">
                      {item.domainLabel}
                    </span>
                    <h3 className="truncate text-sm font-bold text-slate-100 group-hover:text-cyan-300">
                      {item.title}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => handleDelete(item.id, e)}
                    aria-label="Delete decision"
                    className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:bg-rose-500/15 hover:text-rose-300 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                {item.description && (
                  <p className="mt-2 line-clamp-2 text-xs text-slate-400">{item.description}</p>
                )}

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-3 text-xs">
                  <div className="flex items-center gap-1.5 font-semibold text-emerald-300 min-w-0">
                    <Trophy className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{item.recommendedOption}</span>
                    <span className="text-slate-400 font-normal shrink-0">({item.recommendedScore}/100)</span>
                  </div>
                  <div className="flex items-center gap-1 font-semibold text-cyan-300 shrink-0">
                    <span>Open Report</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

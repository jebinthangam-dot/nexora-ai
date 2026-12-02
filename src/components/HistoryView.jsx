import React, { useState, useEffect } from 'react';
import { History, Search, Trash2, ArrowUpRight, Trophy, RefreshCw } from 'lucide-react';
import { api } from '../api.js';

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
      <div className="nexora-glass-card rounded-2xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <History className="h-5 w-5 text-indigo-600" />
              Decision History & SQLite Repository
            </h2>
            <p className="text-sm text-slate-500">
              Review, reload, re-weight, or manage previous comparative analyses stored in the database.
            </p>
          </div>
          <button
            type="button"
            onClick={fetchHistory}
            className="inline-flex items-center gap-1.5 self-start rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
        </div>

        {/* Search & Filter */}
        <form onSubmit={handleSearchSubmit} className="flex flex-wrap gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search past decisions, products, or recommendations..."
              className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <select
            value={domain}
            onChange={(e) => setDomain(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
          >
            <option value="all">All Sectors</option>
            <option value="career">Career & Education</option>
            <option value="finance">Finance & Investing</option>
            <option value="smartphone">Smartphones</option>
            <option value="laptop">Laptops</option>
            <option value="vehicle">Vehicles, Bikes & EVs</option>
            <option value="cloud">Cloud & Software</option>
            <option value="productivity">AI Tools & Productivity</option>
            <option value="audio">Audio & Headphones</option>
            <option value="general">General</option>
          </select>
          <button
            type="submit"
            className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
          >
            Search
          </button>
        </form>

        {error && (
          <div className="rounded-lg bg-rose-50 p-3 text-xs text-rose-700">{error}</div>
        )}

        {loading ? (
          <div className="py-12 text-center text-sm text-slate-500">Loading saved decisions...</div>
        ) : items.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-500">
            No saved decisions matched your query. Run a new comparison to store one!
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {items.map((item) => (
              <div
                key={item.id}
                onClick={() => handleOpen(item.id)}
                className="group cursor-pointer rounded-xl border border-slate-200 bg-slate-50/50 p-4 transition hover:border-indigo-300 hover:bg-white hover:shadow-sm"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <span className="inline-block rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700">
                      {item.domainLabel}
                    </span>
                    <h3 className="truncate text-sm font-bold text-slate-900 group-hover:text-indigo-700">
                      {item.title}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => handleDelete(item.id, e)}
                    aria-label="Delete decision"
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                {item.description && (
                  <p className="mt-2 line-clamp-2 text-xs text-slate-600">{item.description}</p>
                )}

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/70 pt-3 text-xs">
                  <div className="flex items-center gap-1.5 font-semibold text-emerald-700">
                    <Trophy className="h-3.5 w-3.5" />
                    <span>{item.recommendedOption}</span>
                    <span className="text-slate-400 font-normal">({item.recommendedScore}/100)</span>
                  </div>
                  <div className="flex items-center gap-1 font-semibold text-indigo-600">
                    <span>Open Dashboard</span>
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

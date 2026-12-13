/**
 * Frontend API client for Nexora AI backend + Async AI Worker Jobs
 */

async function request(url, options = {}) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  health: () => request('/api/health'),
  domains: () => request('/api/domains'),
  preview: (payload) =>
    request('/api/preview', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  clarify: (payload) =>
    request('/api/clarify', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  chat: (payload) =>
    request('/api/chat', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  listChatSessions: () => request('/api/chat-sessions'),
  deleteChatSession: (sessionId) =>
    request(`/api/chat-sessions/${encodeURIComponent(sessionId)}`, {
      method: 'DELETE',
    }),
  listChats: (sessionId = 'default') =>
    request(`/api/chats?sessionId=${encodeURIComponent(sessionId)}`),
  clearChats: (sessionId = 'default') =>
    request(`/api/chats?sessionId=${encodeURIComponent(sessionId)}`, {
      method: 'DELETE',
    }),
  testLlm: (payload) =>
    request('/api/test-llm', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  analyze: (payload) =>
    request('/api/analyze', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  startWorkerJob: (payload) =>
    request('/api/jobs', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getWorkerJob: (jobId) => request(`/api/jobs/${encodeURIComponent(jobId)}`),
  reweight: (payload) =>
    request('/api/reweight', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  listHistory: ({ search = '', domain = 'all' } = {}) => {
    const params = new URLSearchParams();
    if (search) params.set('search', search);
    if (domain && domain !== 'all') params.set('domain', domain);
    return request(`/api/history?${params.toString()}`);
  },
  getLearningInsights: ({ domain = '', alternatives = [] } = {}) => {
    const params = new URLSearchParams();
    if (domain) params.set('domain', domain);
    if (alternatives?.length) params.set('alternatives', alternatives.join(','));
    return request(`/api/learning-insights?${params.toString()}`);
  },
  getHistoryItem: (id) => request(`/api/history/${encodeURIComponent(id)}`),
  updateHistoryMeta: (id, payload) =>
    request(`/api/history/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteHistoryItem: (id) =>
    request(`/api/history/${encodeURIComponent(id)}`, { method: 'DELETE' }),
};

// Live API Client for FuxRead-M (Fux Manager FastAPI Backend)

async function request(url, opts = {}) {
  const headers = Object.assign({ 'Accept': 'application/json' }, opts.headers || {});
  let body = opts.body;
  if (body && typeof body === 'object' && !(body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(body);
  }
  const res = await fetch(url, {
    method: opts.method || 'GET',
    headers,
    body,
    credentials: 'same-origin',
  });
  const ct = res.headers.get('content-type') || '';
  const data = ct.includes('application/json') ? await res.json().catch(() => ({})) : await res.text();
  if (!res.ok) {
    const err = new Error((data && (data.detail || data.error)) || `HTTP ${res.status}`);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

export const api = {
  get: (url) => request(url),
  post: (url, body) => request(url, { method: 'POST', body }),

  // Health & Auth
  health: () => request('/health'),
  authStatus: () => request('/auth/status'),
  login: (username, password, code) => request('/auth/login', { method: 'POST', body: { username, password, code } }),
  logout: () => request('/auth/logout', { method: 'POST' }),

  // Settings & Providers (12 AI Brains)
  settings: () => request('/settings'),
  saveSettings: (patch) => request('/settings', { method: 'POST', body: patch }),
  providers: () => request('/providers'),
  providerModels: (provider) => request(`/provider/models?provider=${encodeURIComponent(provider)}`),

  // Second Brains & Vault
  brains: () => request('/brains'),
  createBrain: (name) => request('/brains/new', { method: 'POST', body: { name } }),
  deleteBrain: (name) => request('/brains/delete', { method: 'POST', body: { name } }),
  filesList: (dir = '') => request(`/files/list?path=${encodeURIComponent(dir)}`),
  fileRead: (path) => request(`/files/read?path=${encodeURIComponent(path)}`),
  fileSearch: (q) => request(`/files/search?q=${encodeURIComponent(q)}`),
  graph: () => request('/graph'),
  memoryStats: () => request('/memory/stats'),
  backupStatus: () => request('/backup/status'),
  backupNow: () => request('/backup/now', { method: 'POST' }),

  // Chat & Sessions (SQLite FTS5)
  sessions: () => request('/sessions'),
  newSession: () => request('/sessions/new', { method: 'POST' }),
  sessionMessages: (id) => request(`/sessions/${encodeURIComponent(id)}/messages`),
  searchSessions: (q) => request(`/sessions/search?q=${encodeURIComponent(q)}`),
  deleteSession: (id) => request(`/sessions/${encodeURIComponent(id)}/delete`, { method: 'POST' }),

  // Kanban Tasks
  kanban: () => request('/kanban'),
  kanbanHealth: () => request('/kanban/health'),
  kanbanAddTask: (payload) => request('/kanban/task', { method: 'POST', body: payload }),
  kanbanMoveTask: (id, status) => request('/kanban/task/move', { method: 'POST', body: { id, status } }),
  kanbanDeleteTask: (id) => request('/kanban/task/delete', { method: 'POST', body: { id } }),
  kanbanRun: () => request('/kanban/run', { method: 'POST' }),
  kanbanStop: () => request('/kanban/stop', { method: 'POST' }),

  // Loops & Reminders
  loops: () => request('/loops'),
  loopToggle: (slug, enabled) => request('/loops/toggle', { method: 'POST', body: { slug, enabled } }),
  loopRunNow: (slug) => request('/loops/run-now', { method: 'POST', body: { slug } }),
  reminders: () => request('/reminders'),
  addReminder: (payload) => request('/reminders', { method: 'POST', body: payload }),
  deleteReminder: (id) => request('/reminders/delete', { method: 'POST', body: { id } }),

  // Self-Learning
  learnConfig: () => request('/learn/config'),
  learnLog: () => request('/learn/log'),
  learnMetrics: () => request('/learn/metrics'),
  learnRunNow: () => request('/learn/run-now', { method: 'POST' }),
  learnUndo: (commit) => request('/learn/undo', { method: 'POST', body: { commit } }),

  // Agents, Skills, Workflows
  agents: () => request('/agents'),
  skills: () => request('/skills'),
  toggleSkill: (slug, enabled) => request('/skills/toggle', { method: 'POST', body: { slug, enabled } }),
  workflows: () => request('/workflows'),
  workflowRuns: () => request('/workflows/runs'),

  // MCP Hub, Store Packs & Plugins
  mcpList: () => request('/mcp/list'),
  connectCatalog: () => request('/connect/catalog'),
  connectHealth: () => request('/connect/health'),
  connectAdd: (payload) => request('/connect/add', { method: 'POST', body: payload }),
  connectOauthStart: (payload) => request('/connect/oauth/start', { method: 'POST', body: payload }),
  connectUpdate: (payload) => request('/connect/update', { method: 'POST', body: payload }),
  connectTest: (id) => request('/connect/test', { method: 'POST', body: { id } }),
  connectToggle: (id) => request('/connect/toggle', { method: 'POST', body: { id } }),
  connectDelete: (id) => request('/connect/delete', { method: 'POST', body: { id } }),
  packsStore: (refresh = false) => request(`/packs/store?refresh=${refresh ? 1 : 0}`),
  packsInstallUrl: (url) => request('/packs/install-url', { method: 'POST', body: { url } }),
  packsInstall: (payload) => request('/packs/install', { method: 'POST', body: payload }),
  plugins: () => request('/plugins'),
  togglePlugin: (id, enabled) => request('/plugins/toggle', { method: 'POST', body: { id, enabled } }),

  // Chatbots & Omnichannel
  chatbots: () => request('/chatbots'),
  conversations: () => request('/conversations'),
  channels: () => request('/channels'),

  // Usage, Notifications, Inbox
  usageSummary: () => request('/usage/summary'),
  notifications: () => request('/notifications'),
  inbox: () => request('/inbox'),
  terminalStatus: () => request('/terminal/status'),
};

export function wsUrl(path) {
  const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${location.host}${path}`;
}

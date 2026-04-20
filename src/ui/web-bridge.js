// web-bridge.js — replaces Electron IPC with fetch + WebSocket
// Loaded BEFORE i18n.js and main scripts
// Sets window.atelier with the same API as preload.js

(function() {
  // Skip if already set by Electron preload
  if (window.atelier) return;

  const API = '';  // same origin
  const listeners = {};  // channel → [callback]

  // WebSocket connection
  let ws = null;
  let wsReconnectTimer = null;

  function connectWs() {
    const protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
    ws = new WebSocket(`${protocol}//${location.host}`);
    ws.onmessage = (event) => {
      try {
        const { channel, data } = JSON.parse(event.data);
        const cbs = listeners[channel];
        if (cbs) cbs.forEach(cb => cb(data));
      } catch {}
    };
    ws.onclose = () => {
      wsReconnectTimer = setTimeout(connectWs, 2000);
    };
    ws.onerror = () => {};
  }
  connectWs();

  function on(channel, cb) {
    if (!listeners[channel]) listeners[channel] = [];
    listeners[channel].push(cb);
    return () => {
      listeners[channel] = listeners[channel].filter(c => c !== cb);
    };
  }

  async function api(method, path, body) {
    const opts = { method, headers: { 'Content-Type': 'application/json' } };
    if (body) opts.body = JSON.stringify(body);
    const res = await fetch(`${API}${path}`, opts);
    return res.json();
  }

  window.atelier = {
    // Auth
    checkCli: () => api('GET', '/api/check-cli'),
    checkAuth: () => api('GET', '/api/check-auth'),
    login: () => api('POST', '/api/login'),
    onLoginProgress: (cb) => on('login:progress', cb),

    // Personas
    getPersonas: () => api('GET', '/api/personas'),
    updatePersona: (id, fields) => api('PUT', `/api/personas/${id}`, fields),

    // Agents
    getAgents: () => api('GET', '/api/agents'),
    getAgent: (id) => api('GET', `/api/agents/${id}`),
    spawnAgent: (opts) => api('POST', '/api/agents/spawn', opts).then(r => r.id),
    sendToAgent: (id, msg) => api('POST', `/api/agents/${id}/send`, { message: msg }),
    pauseAgent: (id) => api('POST', `/api/agents/${id}/pause`),
    resumeAgent: (id) => api('POST', `/api/agents/${id}/resume`),
    stopAgent: (id) => api('POST', `/api/agents/${id}/stop`),

    // Messages & Logs
    getMessages: (agentId, limit) => api('GET', `/api/agents/${agentId}/messages?limit=${limit || 50}`),
    getLogs: (agentId, limit) => api('GET', `/api/agents/${agentId}/logs?limit=${limit || 30}`),
    getSharedResults: (limit) => api('GET', `/api/shared-results?limit=${limit || 20}`),

    // Real-time events
    onAgentLog: (cb) => on('agent:log', cb),
    onAgentMessage: (cb) => on('agent:message', cb),
    onAgentStatus: (cb) => on('agent:status', cb),
    onAgentResult: (cb) => on('agent:result', cb),
    onAgentStream: (cb) => on('agent:stream', cb),
    onClaudeActivity: (cb) => on('claude:activity', cb),
    getLiveSessions: () => api('GET', '/api/live-sessions'),
    onAgentEvent: (cb) => on('agent:event', cb),

    // Catalog
    getPresetTemplates: () => api('GET', '/api/catalog/templates'),
    getInstalledSkills: () => api('GET', '/api/catalog/skills'),
    getInstalledAgents: () => api('GET', '/api/catalog/agents'),
    getAgentPrompt: (id) => api('GET', `/api/catalog/agent-prompt/${id}`).then(r => r.prompt),
    saveCustomPersona: (p) => api('POST', '/api/catalog/custom-persona', p),

    // Agent window (web version: open in new tab)
    openAgentWindow: (id) => window.open(`/agent-detail.html?agentId=${id}`, '_blank'),

    // Window controls (no-op in web)
    windowMinimize: () => {},
    windowMaximize: () => {},
    windowClose: () => {},
    getPlatform: () => Promise.resolve('web'),
  };
})();

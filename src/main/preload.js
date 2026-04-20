const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('atelier', {
  // ─── Auth ─────────────────────────────────────
  checkCli: () => ipcRenderer.invoke('check-cli'),
  checkAuth: () => ipcRenderer.invoke('check-auth'),
  login: () => ipcRenderer.invoke('login'),
  onLoginProgress: (cb) => {
    const listener = (_event, data) => cb(data);
    ipcRenderer.on('login:progress', listener);
    return () => ipcRenderer.removeListener('login:progress', listener);
  },

  // ─── Personas ─────────────────────────────────
  getPersonas: () => ipcRenderer.invoke('get-personas'),
  updatePersona: (id, fields) => ipcRenderer.invoke('update-persona', id, fields),

  // ─── Agents ───────────────────────────────────
  getAgents: () => ipcRenderer.invoke('get-agents'),
  getAgent: (id) => ipcRenderer.invoke('get-agent', id),
  spawnAgent: (opts) => ipcRenderer.invoke('spawn-agent', opts),
  sendToAgent: (id, msg) => ipcRenderer.invoke('send-to-agent', id, msg),
  pauseAgent: (id) => ipcRenderer.invoke('pause-agent', id),
  resumeAgent: (id) => ipcRenderer.invoke('resume-agent', id),
  stopAgent: (id) => ipcRenderer.invoke('stop-agent', id),

  // ─── History ──────────────────────────────────
  getMessages: (agentId, limit) => ipcRenderer.invoke('get-messages', agentId, limit),
  getLogs: (agentId, limit) => ipcRenderer.invoke('get-logs', agentId, limit),
  getSharedResults: (limit) => ipcRenderer.invoke('get-shared-results', limit),

  // ─── Catalog ───────────────────────────────────
  getPresetTemplates: () => ipcRenderer.invoke('get-preset-templates'),
  getInstalledSkills: () => ipcRenderer.invoke('get-installed-skills'),
  getInstalledAgents: () => ipcRenderer.invoke('get-installed-agents'),
  getAgentPrompt: (id) => ipcRenderer.invoke('get-agent-prompt', id),
  saveCustomPersona: (p) => ipcRenderer.invoke('save-custom-persona', p),

  // ─── Agent window ─────────────────────────────
  openAgentWindow: (id) => ipcRenderer.invoke('open-agent-window', id),

  // ─── Window controls (Windows/Linux) ──────────
  windowMinimize: () => ipcRenderer.invoke('window-minimize'),
  windowMaximize: () => ipcRenderer.invoke('window-maximize'),
  windowClose: () => ipcRenderer.invoke('window-close'),
  getPlatform: () => ipcRenderer.invoke('get-platform'),

  // ─── Real-time events ────────────────────────
  onAgentLog: (cb) => {
    const listener = (_event, data) => cb(data);
    ipcRenderer.on('agent:log', listener);
    return () => ipcRenderer.removeListener('agent:log', listener);
  },
  onAgentMessage: (cb) => {
    const listener = (_event, data) => cb(data);
    ipcRenderer.on('agent:message', listener);
    return () => ipcRenderer.removeListener('agent:message', listener);
  },
  onAgentStatus: (cb) => {
    const listener = (_event, data) => cb(data);
    ipcRenderer.on('agent:status', listener);
    return () => ipcRenderer.removeListener('agent:status', listener);
  },
  onAgentResult: (cb) => {
    const listener = (_event, data) => cb(data);
    ipcRenderer.on('agent:result', listener);
    return () => ipcRenderer.removeListener('agent:result', listener);
  },
  onAgentStream: (cb) => {
    const listener = (_event, data) => cb(data);
    ipcRenderer.on('agent:stream', listener);
    return () => ipcRenderer.removeListener('agent:stream', listener);
  },
  onAgentEvent: (cb) => {
    const listener = (_event, data) => cb(data);
    ipcRenderer.on('agent:event', listener);
    return () => ipcRenderer.removeListener('agent:event', listener);
  },
});

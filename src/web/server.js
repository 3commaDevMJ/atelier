// ─── Mock electron BEFORE any require that needs it ─────────
const Module = require('module');
const path = require('path');
const originalResolve = Module._resolveFilename;
Module._resolveFilename = function(request, parent) {
  if (request === 'electron') return path.join(__dirname, 'electron-mock.js');
  return originalResolve.apply(this, arguments);
};

const express = require('express');
const http = require('http');
const { WebSocketServer, WebSocket } = require('ws');
const { initDb, queries } = require('../main/db');
const agentManager = require('../main/agent-manager');
const sessionWatcher = require('../main/session-watcher');
const catalog = require('../main/catalog');

// Wire WebSocket into the electron mock so emit() broadcasts to browsers
const electronMock = require('./electron-mock');

const PORT = process.env.PORT || 3000;
const app = express();
const server = http.createServer(app);
const wss = new WebSocketServer({ server });

// Connect mock to real WebSocket
electronMock.__setWss(wss);

wss.on('connection', (ws) => {
  ws.on('message', () => {}); // no incoming WS messages expected
});

// ─── Middleware ──────────────────────────────────────────────
app.use(express.json());
app.use(express.static(path.join(__dirname, '..', 'ui')));

// ─── API Routes ─────────────────────────────────────────────

// Auth
app.get('/api/check-cli', async (_req, res) => res.json(await agentManager.checkClaudeCli()));
app.get('/api/check-auth', async (_req, res) => res.json(await agentManager.checkAuth()));
app.post('/api/login', async (_req, res) => {
  const auth = await agentManager.checkAuth();
  res.json(auth.authenticated
    ? { success: true, ...auth }
    : { success: false, message: 'Run `claude login` in your terminal first' });
});

// Personas
app.get('/api/personas', (_req, res) => {
  res.json(queries.getPersonas().map(p => ({ ...p, pixel_grid: JSON.parse(p.pixel_grid || '[]') })));
});

// Agents
app.get('/api/agents', (_req, res) => res.json(queries.getAgents()));
app.get('/api/agents/:id', (req, res) => res.json(queries.getAgent(req.params.id)));
app.post('/api/agents/spawn', async (req, res) => {
  const id = await agentManager.spawnAgent(req.body);
  res.json({ id });
});
app.post('/api/agents/:id/send', async (req, res) => {
  const ok = await agentManager.sendToAgent(req.params.id, req.body.message);
  res.json({ success: ok });
});
app.post('/api/agents/:id/pause', (req, res) => res.json({ success: agentManager.pauseAgent(req.params.id) }));
app.post('/api/agents/:id/resume', (req, res) => res.json({ success: agentManager.resumeAgent(req.params.id) }));
app.post('/api/agents/:id/stop', (req, res) => res.json({ success: agentManager.stopAgent(req.params.id) }));

// Messages & Logs
app.get('/api/agents/:id/messages', (req, res) => res.json(queries.getMessages(req.params.id, +(req.query.limit || 50))));
app.get('/api/agents/:id/logs', (req, res) => res.json(queries.getLogs(req.params.id, +(req.query.limit || 30))));
app.get('/api/shared-results', (req, res) => res.json(queries.getSharedResults(+(req.query.limit || 20))));

// Catalog
app.get('/api/catalog/templates', (_req, res) => res.json(catalog.PRESET_TEMPLATES));
app.get('/api/catalog/skills', (_req, res) => res.json(catalog.getInstalledSkills()));
app.get('/api/catalog/agents', (_req, res) => res.json(catalog.getInstalledAgents()));
app.get('/api/catalog/agent-prompt/:id', (req, res) => res.json({ prompt: catalog.getAgentPrompt(req.params.id) }));
app.post('/api/catalog/custom-persona', (req, res) => {
  const p = req.body;
  const fs = require('fs');
  fs.writeFileSync(path.join(__dirname, '..', '..', 'personas', `${p.id}.md`), p.prompt, 'utf-8');
  res.json({ success: true });
});

app.get('/api/platform', (_req, res) => res.json({ platform: process.platform }));

// Live Claude Code sessions
app.get('/api/live-sessions', (_req, res) => res.json(sessionWatcher.getActiveSessions()));

// ─── Start ──────────────────────────────────────────────────
async function start() {
  await initDb();

  // Start watching Claude Code sessions — broadcast via WebSocket
  sessionWatcher.setBroadcast((channel, data) => {
    const msg = JSON.stringify({ channel, data });
    for (const client of wss.clients) {
      if (client.readyState === WebSocket.OPEN) client.send(msg);
    }
  });
  sessionWatcher.startWatching();

  server.listen(PORT, () => {
    console.log('');
    console.log('  ✦  Atelier Web — Agent Studio');
    console.log('  ─────────────────────────────');
    console.log(`  → http://localhost:${PORT}`);
    console.log('');
    const { exec } = require('child_process');
    if (process.platform === 'darwin') exec(`open http://localhost:${PORT}`);
    else if (process.platform === 'win32') exec(`start http://localhost:${PORT}`);
    else exec(`xdg-open http://localhost:${PORT}`);
  });
}
start();

process.on('SIGINT', () => { agentManager.killAll(); process.exit(0); });
process.on('SIGTERM', () => { agentManager.killAll(); process.exit(0); });

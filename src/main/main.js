const { app, BrowserWindow, ipcMain, shell } = require('electron');
const path = require('path');
const { initDb, queries } = require('./db');
const agentManager = require('./agent-manager');
const catalog = require('./catalog');

let mainWindow;

const isMac = process.platform === 'darwin';
const isWin = process.platform === 'win32';

function createWindow() {
  const winOpts = {
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 700,
    backgroundColor: '#f8f6f1',
    resizable: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  };

  if (isWin) {
    // Windows: frameless + custom title bar in UI
    winOpts.frame = false;
  }
  // Mac/Linux: use default native title bar (draggable out of the box)

  mainWindow = new BrowserWindow(winOpts);

  // Start with login page
  mainWindow.loadFile(path.join(__dirname, '..', 'ui', 'login.html'));

  // Open external links in browser
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });

  if (process.env.NODE_ENV === 'development') {
    mainWindow.webContents.openDevTools({ mode: 'detach' });
  }
}

// ─── IPC Handlers ───────────────────────────────────────────

// Auth
ipcMain.handle('check-cli', () => agentManager.checkClaudeCli());
ipcMain.handle('check-auth', () => agentManager.checkAuth());
ipcMain.handle('login', async () => {
  const { spawn, execSync } = require('child_process');
  try {
    // Use shell:true + inherit so claude login can open the browser
    return new Promise((resolve) => {
      const proc = spawn('claude', ['login'], {
        shell: true,
        env: { ...process.env },
        stdio: ['inherit', 'pipe', 'pipe'],
      });
      let output = '';
      proc.stdout.on('data', (d) => {
        const text = d.toString();
        output += text;
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('login:progress', text.trim());
        }
        // If claude outputs a URL, open it in the system browser as backup
        const urlMatch = text.match(/(https:\/\/[^\s]+)/);
        if (urlMatch) {
          shell.openExternal(urlMatch[1]);
        }
      });
      proc.stderr.on('data', (d) => {
        const text = d.toString();
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('login:progress', text.trim());
        }
        const urlMatch = text.match(/(https:\/\/[^\s]+)/);
        if (urlMatch) {
          shell.openExternal(urlMatch[1]);
        }
      });
      proc.on('close', (code) => resolve({ success: code === 0, output: output.trim() }));
      proc.on('error', (err) => resolve({ success: false, error: err.message }));
    });
  } catch (e) {
    return { success: false, error: e.message || 'claude CLI not found' };
  }
});

// Personas
ipcMain.handle('get-personas', () => {
  const personas = queries.getPersonas();
  return personas.map(p => ({
    ...p,
    pixel_grid: JSON.parse(p.pixel_grid || '[]'),
  }));
});
ipcMain.handle('update-persona', (_e, id, fields) => {
  if (fields.pixel_grid) fields.pixel_grid = JSON.stringify(fields.pixel_grid);
  queries.updatePersona(id, fields);
  return queries.getPersona(id);
});

// Agents
ipcMain.handle('get-agents', () => queries.getAgents());
ipcMain.handle('get-agent', (_e, id) => queries.getAgent(id));
ipcMain.handle('spawn-agent', (_e, opts) => {
  const id = agentManager.spawnAgent({
    personaId: opts.personaId,
    name: opts.name,
    task: opts.task,
    cwd: opts.cwd,
    model: opts.model,
  });
  return id;
});
ipcMain.handle('send-to-agent', (_e, id, msg) => agentManager.sendToAgent(id, msg));
ipcMain.handle('pause-agent', (_e, id) => agentManager.pauseAgent(id));
ipcMain.handle('resume-agent', (_e, id) => agentManager.resumeAgent(id));
ipcMain.handle('stop-agent', (_e, id) => agentManager.stopAgent(id));

// History
ipcMain.handle('get-messages', (_e, agentId, limit) => queries.getMessages(agentId, limit));
ipcMain.handle('get-logs', (_e, agentId, limit) => queries.getLogs(agentId, limit));
ipcMain.handle('get-shared-results', (_e, limit) => queries.getSharedResults(limit));

// Window controls (Windows/Linux)
ipcMain.handle('window-minimize', () => mainWindow?.minimize());
ipcMain.handle('window-maximize', () => {
  if (mainWindow?.isMaximized()) mainWindow.unmaximize();
  else mainWindow?.maximize();
});
ipcMain.handle('window-close', () => mainWindow?.close());
ipcMain.handle('get-platform', () => process.platform);

// Open agent in separate window
ipcMain.handle('open-agent-window', (_e, agentId) => {
  const agentWin = new BrowserWindow({
    width: 720,
    height: 800,
    minWidth: 500,
    minHeight: 600,
    backgroundColor: '#f8f6f1',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  agentWin.loadFile(path.join(__dirname, '..', 'ui', 'agent-detail.html'), {
    query: { agentId },
  });

  // Forward agent events to this window too
  const forwardLog = (_ev, data) => {
    if (!agentWin.isDestroyed()) agentWin.webContents.send('agent:log', data);
  };
  const forwardStatus = (_ev, data) => {
    if (!agentWin.isDestroyed()) agentWin.webContents.send('agent:status', data);
  };
  mainWindow.webContents.on('ipc-message', (ev, channel, data) => {
    if (channel === 'agent:log' && !agentWin.isDestroyed()) agentWin.webContents.send('agent:log', data);
  });

  agentWin.on('closed', () => {});
});

// Catalog — templates, skills, installed agents
ipcMain.handle('get-preset-templates', () => catalog.PRESET_TEMPLATES);
ipcMain.handle('get-installed-skills', () => catalog.getInstalledSkills());
ipcMain.handle('get-installed-agents', () => catalog.getInstalledAgents());
ipcMain.handle('get-agent-prompt', (_e, id) => catalog.getAgentPrompt(id));

// Save custom persona
ipcMain.handle('save-custom-persona', (_e, persona) => {
  const fs = require('fs');
  const personaPath = path.join(__dirname, '..', '..', 'personas', `${persona.id}.md`);
  fs.writeFileSync(personaPath, persona.prompt, 'utf-8');
  // Also save to DB
  const existing = queries.getPersona(persona.id);
  if (existing) {
    queries.updatePersona(persona.id, {
      name: persona.name, color: persona.color, ink: persona.ink,
      system_prompt: persona.prompt, model: persona.model || 'sonnet',
      pixel_grid: JSON.stringify(persona.pixelGrid || []),
    });
  } else {
    // Insert via raw SQL since createAgent-style helper doesn't exist for personas
    const { getDb } = require('./db');
    getDb().run(
      'INSERT INTO personas (id, name, color, ink, pixel_grid, system_prompt, model) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [persona.id, persona.name, persona.color, persona.ink,
       JSON.stringify(persona.pixelGrid || []), persona.prompt, persona.model || 'sonnet']
    );
  }
  return { success: true };
});

// Navigate to studio
ipcMain.handle('navigate-studio', () => {
  mainWindow.loadFile(path.join(__dirname, '..', 'ui', 'index.html'));
});

// ─── App lifecycle ──────────────────────────────────────────

app.whenReady().then(async () => {
  await initDb();
  createWindow();
});

app.on('window-all-closed', () => {
  agentManager.killAll();
  if (process.platform !== 'darwin') app.quit();
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});

app.on('before-quit', () => {
  agentManager.killAll();
});

const { spawn, execSync } = require('child_process');
const path = require('path');
const fs = require('fs');
const { v4: uuid } = require('uuid');
const { queries } = require('./db');

const activeProcesses = new Map();

// Broadcast to ALL open Electron windows
function emit(channel, data) {
  const { BrowserWindow } = require('electron');
  for (const win of BrowserWindow.getAllWindows()) {
    if (!win.isDestroyed()) win.webContents.send(channel, data);
  }
}

// ─── CLI helpers ────────────────────────────────────────────

let claudePath = null;
function getClaudePath() {
  if (claudePath) return claudePath;
  try {
    claudePath = execSync('which claude', { encoding: 'utf-8' }).trim();
  } catch {
    claudePath = 'claude';
  }
  return claudePath;
}

async function checkClaudeCli() {
  return new Promise((resolve) => {
    const proc = spawn('claude', ['--version'], { shell: true });
    let output = '';
    proc.stdout.on('data', (d) => { output += d.toString(); });
    proc.on('close', (code) => resolve({ installed: code === 0, version: output.trim() }));
    proc.on('error', () => resolve({ installed: false, version: null }));
  });
}

async function checkAuth() {
  return new Promise((resolve) => {
    const proc = spawn('claude', ['auth', 'status'], { shell: true, timeout: 5000 });
    let output = '';
    proc.stdout.on('data', (d) => { output += d.toString(); });
    proc.on('close', (code) => {
      try {
        const info = JSON.parse(output.trim());
        if (info.loggedIn) {
          resolve({
            authenticated: true,
            account: `${info.email || ''} · ${info.subscriptionType || 'Claude'}`.trim(),
            email: info.email, plan: info.subscriptionType,
          });
        } else {
          resolve({ authenticated: false });
        }
      } catch {
        resolve({ authenticated: code === 0, account: output.trim() || 'Claude' });
      }
    });
    proc.on('error', () => resolve({ authenticated: false }));
  });
}

// ─── Load persona system prompt ─────────────────────────────

function loadPersonaPrompt(personaId) {
  // Try catalog (installed agents + custom personas)
  const catalog = require('./catalog');
  const prompt = catalog.getAgentPrompt(personaId);
  if (prompt) return prompt;
  // Fallback to DB
  const persona = queries.getPersona(personaId);
  return persona?.system_prompt || '';
}

// ─── Run claude --print (one-shot, returns response) ────────

function runClaude({ agentId, message, sessionId, systemPrompt, model, cwd }) {
  return new Promise((resolve) => {
    const args = ['--print', '--model', model || 'sonnet', '--verbose',
                  '--output-format', 'stream-json'];

    // Resume existing session or start new one with session-id
    if (sessionId) {
      args.push('--resume', sessionId);
    }

    if (systemPrompt && !sessionId) {
      // Only set system prompt on first message (new session)
      args.push('--system-prompt', systemPrompt);
    }

    args.push(message);

    const proc = spawn(getClaudePath(), args, {
      cwd: cwd || process.env.HOME,
      shell: false,
      env: { ...process.env },
    });

    activeProcesses.set(agentId, { proc });

    let fullResponse = '';
    let detectedSessionId = null;
    let buffer = '';

    proc.stdout.on('data', (chunk) => {
      buffer += chunk.toString();
      const lines = buffer.split('\n');
      buffer = lines.pop();

      for (const line of lines) {
        if (!line.trim()) continue;
        try {
          const event = JSON.parse(line);
          handleStreamEvent(agentId, event, (text) => { fullResponse += text; });
          // Capture session ID from result
          if (event.type === 'result' && event.session_id) {
            detectedSessionId = event.session_id;
          }
        } catch {
          // Plain text fallback
          fullResponse += line + '\n';
          queries.addLog({ agentId, kind: 'stream', text: line.slice(0, 300) });
          emit('agent:log', { agentId, kind: 'stream', text: line.slice(0, 300) });
        }
      }
    });

    proc.stderr.on('data', (chunk) => {
      const text = chunk.toString().trim();
      if (text && !text.startsWith('Warning:')) {
        queries.addLog({ agentId, kind: 'error', text: text.slice(0, 300) });
        emit('agent:log', { agentId, kind: 'error', text: text.slice(0, 300) });
      }
    });

    proc.on('close', (code) => {
      activeProcesses.delete(agentId);
      resolve({ code, response: fullResponse.trim(), sessionId: detectedSessionId });
    });

    proc.on('error', (err) => {
      activeProcesses.delete(agentId);
      resolve({ code: 1, response: '', error: err.message });
    });
  });
}

// ─── Handle stream-json events ──────────────────────────────

function handleStreamEvent(agentId, event, appendResponse) {
  switch (event.type) {
    case 'assistant': {
      const content = event.message?.content || [];
      for (const block of content) {
        if (block.type === 'text' && block.text) {
          appendResponse(block.text);
          // Emit streaming chunk so UI shows text appearing in real-time
          emit('agent:stream', { agentId, chunk: block.text });
          // Also log a preview
          const preview = block.text.slice(0, 200).replace(/\n/g, ' ');
          queries.addLog({ agentId, kind: 'stream', text: preview });
          emit('agent:log', { agentId, kind: 'stream', text: preview });
        } else if (block.type === 'tool_use') {
          const toolText = `${block.name || 'tool'}: ${JSON.stringify(block.input || {}).slice(0, 150)}`;
          queries.addLog({ agentId, kind: 'tool', text: toolText });
          emit('agent:log', { agentId, kind: 'tool', text: toolText });
        }
      }
      break;
    }
    case 'result': {
      const cost = event.total_cost_usd || 0;
      const inputTokens = event.total_input_tokens || 0;
      const outputTokens = event.total_output_tokens || 0;
      const tokens = inputTokens + outputTokens;
      // Update agent stats
      const agent = queries.getAgent(agentId);
      if (agent) {
        queries.updateAgent(agentId, {
          tokens: (agent.tokens || 0) + tokens,
          cost: (agent.cost || 0) + cost,
        });
      }
      emit('agent:result', { agentId, cost, tokens });
      break;
    }
    case 'error': {
      const errText = event.error?.message || 'Unknown error';
      queries.addLog({ agentId, kind: 'error', text: errText });
      emit('agent:log', { agentId, kind: 'error', text: errText });
      break;
    }
  }
}

// ─── Spawn agent (first message) ────────────────────────────

async function spawnAgent({ personaId, name, task, cwd, model }) {
  const id = uuid();
  const systemPrompt = loadPersonaPrompt(personaId);
  const persona = queries.getPersona(personaId);
  const agentModel = model || persona?.model || 'sonnet';

  queries.createAgent({
    id, personaId, name,
    task, cwd: cwd || process.env.HOME,
    model: agentModel,
  });
  queries.updateAgent(id, { status: 'working', started_at: new Date().toISOString() });

  emit('agent:status', { agentId: id, status: 'working', name, personaId, task });

  // Store user message
  queries.addMessage({ agentId: id, role: 'user', content: task });
  emit('agent:message', { agentId: id, role: 'user', text: task });
  queries.addLog({ agentId: id, kind: 'info', text: `Task: ${task.slice(0, 100)}` });
  emit('agent:log', { agentId: id, kind: 'info', text: `Task: ${task.slice(0, 100)}` });

  // Run claude
  const result = await runClaude({
    agentId: id, message: task, systemPrompt, model: agentModel, cwd,
  });

  // Store response and emit full message to UI
  if (result.response) {
    queries.addMessage({ agentId: id, role: 'assistant', content: result.response });
    emit('agent:message', { agentId: id, role: 'assistant', text: result.response });
  }

  if (result.sessionId) {
    queries.setSetting(`session:${id}`, result.sessionId);
  }

  const finalStatus = result.code === 0 ? 'done' : 'error';
  queries.updateAgent(id, { status: finalStatus, progress: result.code === 0 ? 1.0 : 0 });
  queries.addLog({ agentId: id, kind: finalStatus === 'done' ? 'done' : 'error',
                   text: finalStatus === 'done' ? 'Completed' : `Exit code: ${result.code}` });
  emit('agent:log', { agentId: id, kind: finalStatus === 'done' ? 'done' : 'error',
                       text: finalStatus === 'done' ? 'Completed' : `Exit: ${result.code}` });
  emit('agent:status', { agentId: id, status: finalStatus });

  return id;
}

// ─── Send follow-up message ─────────────────────────────────

async function sendToAgent(agentId, message) {
  const agent = queries.getAgent(agentId);
  if (!agent) return false;

  const sessionId = queries.getSetting(`session:${agentId}`);
  const persona = queries.getPersona(agent.persona_id);
  const model = agent.model || persona?.model || 'sonnet';

  // Update status
  queries.updateAgent(agentId, { status: 'working' });
  emit('agent:status', { agentId, status: 'working' });

  // Store user message
  queries.addMessage({ agentId, role: 'user', content: message });
  emit('agent:message', { agentId, role: 'user', text: message });
  queries.addLog({ agentId, kind: 'info', text: `User: ${message.slice(0, 100)}` });
  emit('agent:log', { agentId, kind: 'info', text: `User: ${message.slice(0, 100)}` });

  // Run claude with --resume if we have a session
  const result = await runClaude({
    agentId, message,
    sessionId: sessionId || undefined,
    model, cwd: agent.cwd || process.env.HOME,
  });

  // Store response and emit to UI
  if (result.response) {
    queries.addMessage({ agentId, role: 'assistant', content: result.response });
    emit('agent:message', { agentId, role: 'assistant', text: result.response });
  }

  if (result.sessionId) {
    queries.setSetting(`session:${agentId}`, result.sessionId);
  }

  const finalStatus = result.code === 0 ? 'done' : 'error';
  queries.updateAgent(agentId, { status: finalStatus });
  emit('agent:status', { agentId, status: finalStatus });

  return true;
}

// ─── Stop agent ─────────────────────────────────────────────

function stopAgent(agentId) {
  const entry = activeProcesses.get(agentId);
  if (entry) {
    try {
      if (process.platform === 'win32') {
        spawn('taskkill', ['/pid', String(entry.proc.pid), '/f', '/t']);
      } else {
        entry.proc.kill('SIGTERM');
      }
    } catch {}
    activeProcesses.delete(agentId);
  }
  queries.updateAgent(agentId, { status: 'done' });
  emit('agent:status', { agentId, status: 'done' });
  return true;
}

function pauseAgent(agentId) {
  const entry = activeProcesses.get(agentId);
  if (entry && process.platform !== 'win32') {
    try { entry.proc.kill('SIGSTOP'); } catch {}
  }
  queries.updateAgent(agentId, { status: 'paused' });
  emit('agent:status', { agentId, status: 'paused' });
  return true;
}

function resumeAgent(agentId) {
  const entry = activeProcesses.get(agentId);
  if (entry && process.platform !== 'win32') {
    try { entry.proc.kill('SIGCONT'); } catch {}
  }
  queries.updateAgent(agentId, { status: 'working' });
  emit('agent:status', { agentId, status: 'working' });
  return true;
}

function killAll() {
  for (const [id, entry] of activeProcesses) {
    try { entry.proc.kill('SIGTERM'); } catch {}
  }
  activeProcesses.clear();
}

function getActiveAgents() {
  return Array.from(activeProcesses.keys());
}

module.exports = {
  checkClaudeCli, checkAuth,
  spawnAgent, sendToAgent,
  pauseAgent, resumeAgent, stopAgent,
  killAll, getActiveAgents,
};

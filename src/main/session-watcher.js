const fs = require('fs');
const path = require('path');
const os = require('os');
const { execSync } = require('child_process');

const CLAUDE_DIR = path.join(os.homedir(), '.claude');
const PROJECTS_DIR = path.join(CLAUDE_DIR, 'projects');
const SESSIONS_DIR = path.join(CLAUDE_DIR, 'sessions');

// Track file positions for tailing
const filePositions = new Map();
let broadcastFn = null;

function setBroadcast(fn) { broadcastFn = fn; }

// ─── Get active Claude Code sessions ────────────────────────

function getActiveSessions() {
  // Find claude processes
  let procs = [];
  try {
    const ps = execSync('ps aux', { encoding: 'utf-8' });
    const lines = ps.split('\n').filter(l => /\bclaude\b/.test(l) && !/grep|Claude\.app|Helper/.test(l));
    procs = lines.map(l => {
      const parts = l.trim().split(/\s+/);
      return { pid: parts[1], cpu: parts[2], mem: parts[3], time: parts[9] };
    });
  } catch {}

  // Find recently modified session files (active conversations)
  const sessions = [];
  if (!fs.existsSync(PROJECTS_DIR)) return { procs, sessions };

  const projectDirs = fs.readdirSync(PROJECTS_DIR, { withFileTypes: true })
    .filter(d => d.isDirectory());

  const now = Date.now();
  const RECENT_MS = 2 * 60 * 60 * 1000; // 2 hours

  for (const dir of projectDirs) {
    const dirPath = path.join(PROJECTS_DIR, dir.name);
    let files;
    try { files = fs.readdirSync(dirPath).filter(f => f.endsWith('.jsonl')); } catch { continue; }

    for (const file of files) {
      const filePath = path.join(dirPath, file);
      let stat;
      try { stat = fs.statSync(filePath); } catch { continue; }
      if (now - stat.mtimeMs < RECENT_MS) {
        // Decode project path from directory name
        const projectPath = dir.name.replace(/-/g, '/').replace(/^\//, '');
        const projectName = projectPath.split('/').filter(Boolean).pop() || projectPath;
        sessions.push({
          id: file.replace('.jsonl', ''),
          project: projectPath,
          projectName,
          file: filePath,
          lastModified: stat.mtimeMs,
          size: stat.size,
          active: (now - stat.mtimeMs) < 1 * 60 * 1000, // modified in last 1 min = active
        });
      }
    }
  }

  sessions.sort((a, b) => b.lastModified - a.lastModified);
  return { procs, sessions };
}

// ─── Tail a session file for new events ─────────────────────

function tailSession(filePath) {
  const pos = filePositions.get(filePath) || 0;
  const stat = fs.statSync(filePath);

  if (stat.size <= pos) return [];

  const fd = fs.openSync(filePath, 'r');
  const buffer = Buffer.alloc(stat.size - pos);
  fs.readSync(fd, buffer, 0, buffer.length, pos);
  fs.closeSync(fd);
  filePositions.set(filePath, stat.size);

  const lines = buffer.toString('utf-8').split('\n').filter(l => l.trim());
  const events = [];

  for (const line of lines) {
    try {
      const event = JSON.parse(line);
      events.push(parseSessionEvent(event));
    } catch {}
  }

  return events.filter(Boolean);
}

function parseSessionEvent(event) {
  const type = event.type;
  if (type === 'assistant') {
    const content = event.message?.content || [];
    for (const block of content) {
      if (block.type === 'text' && block.text) {
        return { kind: 'stream', text: block.text.slice(0, 150) };
      }
      if (block.type === 'tool_use') {
        const name = block.name || 'tool';
        const input = block.input || {};
        let detail = '';
        if (name === 'Read') detail = input.file_path || '';
        else if (name === 'Edit') detail = input.file_path || '';
        else if (name === 'Write') detail = input.file_path || '';
        else if (name === 'Bash') detail = (input.command || '').slice(0, 80);
        else if (name === 'Grep') detail = input.pattern || '';
        else if (name === 'Glob') detail = input.pattern || '';
        else detail = JSON.stringify(input).slice(0, 80);
        return { kind: name.toLowerCase(), text: `${name}: ${detail}` };
      }
    }
  }
  if (type === 'user') {
    const content = event.message?.content || '';
    const text = typeof content === 'string' ? content : (content[0]?.text || '');
    return { kind: 'user', text: text.slice(0, 100) };
  }
  return null;
}

// ─── Watch loop — polls active sessions ─────────────────────

let watchInterval = null;

function startWatching() {
  if (watchInterval) return;

  watchInterval = setInterval(() => {
    const { sessions } = getActiveSessions();
    for (const session of sessions.filter(s => s.active).slice(0, 20)) { // watch active sessions
      const events = tailSession(session.file);
      for (const event of events) {
        if (broadcastFn) {
          broadcastFn('claude:activity', {
            sessionId: session.id,
            project: session.project,
            ...event,
          });
        }
      }
    }
  }, 1000); // poll every 1 second
}

function stopWatching() {
  if (watchInterval) { clearInterval(watchInterval); watchInterval = null; }
}

module.exports = { getActiveSessions, startWatching, stopWatching, setBroadcast };

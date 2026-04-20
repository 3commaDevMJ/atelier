const path = require('path');
const fs = require('fs');

const DB_PATH = path.join(__dirname, '..', '..', 'data', 'atelier.db');
const DB_DIR = path.dirname(DB_PATH);

let db;
let SQL;

async function initDb() {
  if (db) return db;

  const initSqlJs = require('sql.js');
  SQL = await initSqlJs();

  // Load existing DB or create new
  if (fs.existsSync(DB_PATH)) {
    const buffer = fs.readFileSync(DB_PATH);
    db = new SQL.Database(buffer);
  } else {
    fs.mkdirSync(DB_DIR, { recursive: true });
    db = new SQL.Database();
  }

  db.run('PRAGMA foreign_keys = ON');
  migrate(db);
  save();
  return db;
}

function save() {
  if (!db) return;
  const data = db.export();
  fs.writeFileSync(DB_PATH, Buffer.from(data));
}

function getDb() {
  if (!db) throw new Error('DB not initialized. Call initDb() first.');
  return db;
}

// Helper: run query and return all rows as objects
function all(sql, params = []) {
  const stmt = getDb().prepare(sql);
  if (params.length) stmt.bind(params);
  const rows = [];
  while (stmt.step()) rows.push(stmt.getAsObject());
  stmt.free();
  return rows;
}

// Helper: run query and return first row
function get(sql, params = []) {
  const rows = all(sql, params);
  return rows[0] || null;
}

// Helper: run statement (INSERT/UPDATE/DELETE)
function run(sql, params = []) {
  getDb().run(sql, params);
  save();
}

function migrate() {
  const d = getDb();
  d.run(`
    CREATE TABLE IF NOT EXISTS personas (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      color TEXT NOT NULL,
      ink TEXT NOT NULL,
      pixel_grid TEXT,
      system_prompt TEXT NOT NULL DEFAULT '',
      model TEXT DEFAULT 'sonnet',
      created_at TEXT DEFAULT (datetime('now'))
    )
  `);
  d.run(`
    CREATE TABLE IF NOT EXISTS agents (
      id TEXT PRIMARY KEY,
      persona_id TEXT NOT NULL,
      name TEXT NOT NULL,
      status TEXT DEFAULT 'idle',
      task TEXT,
      cwd TEXT,
      model TEXT,
      progress REAL DEFAULT 0,
      tokens INTEGER DEFAULT 0,
      cost REAL DEFAULT 0,
      pid INTEGER,
      started_at TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    )
  `);
  d.run(`
    CREATE TABLE IF NOT EXISTS messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      agent_id TEXT NOT NULL,
      role TEXT NOT NULL,
      content TEXT NOT NULL,
      tokens INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now'))
    )
  `);
  d.run(`
    CREATE TABLE IF NOT EXISTS logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      agent_id TEXT NOT NULL,
      kind TEXT NOT NULL,
      text TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now'))
    )
  `);
  d.run(`
    CREATE TABLE IF NOT EXISTS shared_results (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      from_agent_id TEXT NOT NULL,
      kind TEXT NOT NULL,
      title TEXT NOT NULL,
      summary TEXT,
      next_action TEXT,
      attachments TEXT,
      shared_with TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    )
  `);
  d.run(`
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    )
  `);

  // Seed default personas
  const count = get('SELECT COUNT(*) as c FROM personas');
  if (count && count.c === 0) {
    const seeds = [
      ['polyglot', 'Polyglot Dev', 'oklch(0.55 0.17 235)', 'oklch(0.32 0.12 235)',
       JSON.stringify(['............','..BBBBBBBB..','..BBBBBBBB..','.BBEBBBBEBB.','.BBEBBBBEBB.','.BBBBBBBBBB.','..BBBBBBBB..','..B.BBBB.B..','..B.BBBB.B..','..B......B..','............']),
       '', 'sonnet'],
      ['designer', 'UI/UX Designer', 'oklch(0.64 0.17 340)', 'oklch(0.35 0.13 340)',
       JSON.stringify(['............','....BBBB....','..BBBBBBBB..','.BBBBEEBBB..','.BBBBEEBBB..','.BBBBBBBBBB.','..BBBBBBBB..','...BB..BB...','..BBB..BBB..','..BB....BB..','............']),
       '', 'sonnet'],
      ['labor', 'Labor Consultant', 'oklch(0.60 0.15 65)', 'oklch(0.38 0.11 60)',
       JSON.stringify(['............','..BBBBBBBB..','..BBBBBBBB..','.BBEBBBBBEB.','.BBEBBBBBEB.','.BBBBBBBBBB.','.BBBBBBBBBB.','..BBBBBBBB..','..BB....BB..','..BB....BB..','............']),
       '', 'opus'],
    ];
    for (const s of seeds) {
      run('INSERT INTO personas (id, name, color, ink, pixel_grid, system_prompt, model) VALUES (?, ?, ?, ?, ?, ?, ?)', s);
    }
  }
}

// --- Query helpers ---
const queries = {
  getPersonas: () => all('SELECT * FROM personas ORDER BY created_at'),
  getPersona: (id) => get('SELECT * FROM personas WHERE id = ?', [id]),
  updatePersona: (id, fields) => {
    const keys = Object.keys(fields);
    const sets = keys.map(k => `${k} = ?`).join(', ');
    run(`UPDATE personas SET ${sets} WHERE id = ?`, [...Object.values(fields), id]);
  },

  getAgents: () => all('SELECT * FROM agents ORDER BY created_at DESC'),
  getAgent: (id) => get('SELECT * FROM agents WHERE id = ?', [id]),
  createAgent: (agent) => {
    run('INSERT INTO agents (id, persona_id, name, status, task, cwd, model) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [agent.id, agent.personaId, agent.name, 'idle', agent.task, agent.cwd, agent.model]);
  },
  updateAgent: (id, fields) => {
    const keys = Object.keys(fields).filter(k => fields[k] !== undefined);
    if (keys.length === 0) return;
    const sets = keys.map(k => `${k} = ?`).join(', ');
    run(`UPDATE agents SET ${sets} WHERE id = ?`, [...keys.map(k => fields[k]), id]);
  },
  deleteAgent: (id) => run('DELETE FROM agents WHERE id = ?', [id]),

  getMessages: (agentId, limit = 50) => all('SELECT * FROM messages WHERE agent_id = ? ORDER BY created_at DESC LIMIT ?', [agentId, limit]),
  addMessage: (msg) => run('INSERT INTO messages (agent_id, role, content, tokens) VALUES (?, ?, ?, ?)', [msg.agentId, msg.role, msg.content, msg.tokens || 0]),

  getLogs: (agentId, limit = 30) => all('SELECT * FROM logs WHERE agent_id = ? ORDER BY id DESC LIMIT ?', [agentId, limit]),
  addLog: (log) => run('INSERT INTO logs (agent_id, kind, text) VALUES (?, ?, ?)', [log.agentId, log.kind, log.text]),

  getSharedResults: (limit = 20) => all('SELECT * FROM shared_results ORDER BY created_at DESC LIMIT ?', [limit]),
  addSharedResult: (r) => run(
    'INSERT INTO shared_results (from_agent_id, kind, title, summary, next_action, attachments, shared_with) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [r.fromAgentId, r.kind, r.title, r.summary, r.nextAction, JSON.stringify(r.attachments || []), JSON.stringify(r.sharedWith || [])]
  ),

  getSetting: (key) => { const r = get('SELECT value FROM settings WHERE key = ?', [key]); return r ? r.value : null; },
  setSetting: (key, value) => run('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', [key, value]),
};

module.exports = { initDb, getDb, queries };

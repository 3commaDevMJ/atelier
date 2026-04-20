const fs = require('fs');
const path = require('path');
const os = require('os');

const CLAUDE_DIR = path.join(os.homedir(), '.claude');
const SKILLS_DIR = path.join(CLAUDE_DIR, 'skills');
const AGENTS_DIR = path.join(CLAUDE_DIR, 'agents');

// Parse YAML-like frontmatter from markdown
function parseFrontmatter(content) {
  const match = content.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!match) return { meta: {}, body: content };
  const meta = {};
  match[1].split('\n').forEach(line => {
    const [key, ...rest] = line.split(':');
    if (key && rest.length) {
      let val = rest.join(':').trim();
      // Parse arrays like ["Read", "Grep"]
      if (val.startsWith('[')) {
        try { val = JSON.parse(val); } catch {}
      }
      // Remove quotes
      if (typeof val === 'string') val = val.replace(/^["']|["']$/g, '');
      meta[key.trim()] = val;
    }
  });
  return { meta, body: match[2] };
}

// ─── Installed Skills ───────────────────────────────────────

function getInstalledSkills() {
  if (!fs.existsSync(SKILLS_DIR)) return [];
  const dirs = fs.readdirSync(SKILLS_DIR, { withFileTypes: true })
    .filter(d => d.isDirectory())
    .map(d => d.name);

  return dirs.map(name => {
    const skillFile = path.join(SKILLS_DIR, name, 'SKILL.md');
    if (!fs.existsSync(skillFile)) return { id: name, name, description: '' };
    const content = fs.readFileSync(skillFile, 'utf-8');
    const { meta, body } = parseFrontmatter(content);
    return {
      id: name,
      name: meta.name || name,
      description: meta.description || '',
      origin: meta.origin || '',
      // First 200 chars of body as preview
      preview: body.trim().slice(0, 200),
    };
  }).sort((a, b) => a.name.localeCompare(b.name));
}

// ─── Installed Agents (Claude Code agents) ──────────────────

function getInstalledAgents() {
  if (!fs.existsSync(AGENTS_DIR)) return [];
  const files = fs.readdirSync(AGENTS_DIR)
    .filter(f => f.endsWith('.md'));

  return files.map(f => {
    const content = fs.readFileSync(path.join(AGENTS_DIR, f), 'utf-8');
    const { meta, body } = parseFrontmatter(content);
    return {
      id: f.replace('.md', ''),
      name: meta.name || f.replace('.md', ''),
      description: meta.description || '',
      tools: meta.tools || [],
      model: meta.model || 'sonnet',
      prompt: body.trim(),
    };
  }).sort((a, b) => a.name.localeCompare(b.name));
}

// ─── Preset Agent Templates ─────────────────────────────────

const PRESET_TEMPLATES = [
  {
    id: 'polyglot-dev', name: 'Polyglot Dev', category: 'development',
    description: 'Full-stack developer fluent in Java, TypeScript, Dart, Kotlin, Go, Python',
    color: 'oklch(0.55 0.17 235)', ink: 'oklch(0.32 0.12 235)',
    model: 'sonnet', icon: 'dev',
    pixelGrid: ['............','..BBBBBBBB..','..BBBBBBBB..','.BBEBBBBEBB.','.BBEBBBBEBB.','.BBBBBBBBBB.','..BBBBBBBB..','..B.BBBB.B..','..B.BBBB.B..','..B......B..','............'],
  },
  {
    id: 'ui-ux-designer', name: 'UI/UX Designer', category: 'design',
    description: 'Interface design, design systems, CSS, responsive, accessibility',
    color: 'oklch(0.64 0.17 340)', ink: 'oklch(0.35 0.13 340)',
    model: 'sonnet', icon: 'design',
    pixelGrid: ['............','....BBBB....','..BBBBBBBB..','.BBBBEEBBB..','.BBBBEEBBB..','.BBBBBBBBBB.','..BBBBBBBB..','...BB..BB...','..BBB..BBB..','..BB....BB..','............'],
  },
  {
    id: 'labor-consultant', name: 'Labor Consultant', category: 'legal',
    description: 'Korean labor law, 4대보험, employment contracts, compliance',
    color: 'oklch(0.60 0.15 65)', ink: 'oklch(0.38 0.11 60)',
    model: 'opus', icon: 'legal',
    pixelGrid: ['............','..BBBBBBBB..','..BBBBBBBB..','.BBEBBBBBEB.','.BBEBBBBBEB.','.BBBBBBBBBB.','.BBBBBBBBBB.','..BBBBBBBB..','..BB....BB..','..BB....BB..','............'],
  },
  {
    id: 'code-reviewer', name: 'Code Reviewer', category: 'development',
    description: 'Reviews code for bugs, security vulnerabilities, and quality issues',
    color: 'oklch(0.58 0.15 145)', ink: 'oklch(0.30 0.12 145)',
    model: 'sonnet', icon: 'review',
    pixelGrid: ['............','..BBBBBBBB..','..BBBBBBBB..','.BBBEBBEBBB.','.BBBEBBEBBB.','.BBBBBBBBBB.','..BBBBBBBB..','..BB.BB.BB..','..BB.BB.BB..','............','............'],
  },
  {
    id: 'tdd-guide', name: 'TDD Guide', category: 'development',
    description: 'Test-driven development specialist. Write tests first, then implement.',
    color: 'oklch(0.55 0.17 180)', ink: 'oklch(0.30 0.12 180)',
    model: 'sonnet', icon: 'test',
    pixelGrid: ['............','...BBBBBB...','..BBBBBBBB..','.BBEBBBBEBB.','.BBEBBBBEBB.','.BBBBBBBBBB.','.BBBBBBBBBB.','..B.BBBB.B..','..B......B..','............','............'],
  },
  {
    id: 'security-analyst', name: 'Security Analyst', category: 'security',
    description: 'OWASP Top 10, vulnerability scanning, secret detection, penetration testing',
    color: 'oklch(0.55 0.18 25)', ink: 'oklch(0.30 0.14 25)',
    model: 'sonnet', icon: 'security',
    pixelGrid: ['............','....BBBB....','...BBBBBB...','.BBBBEEBBB..','.BBBBEEBBB..','.BBBBBBBBBB.','..BBBBBBBB..','...BBBBBB...','....BBBB....','............','............'],
  },
  {
    id: 'db-specialist', name: 'DB Specialist', category: 'development',
    description: 'PostgreSQL, MySQL, query optimization, schema design, migrations',
    color: 'oklch(0.55 0.15 290)', ink: 'oklch(0.30 0.12 290)',
    model: 'sonnet', icon: 'db',
    pixelGrid: ['............','..BBBBBBBB..','..BBBBBBBB..','.BBEBBBBBEB.','.BBEBBBBBEB.','.BBBBBBBBBB.','.BBBBBBBBBB.','..BBBBBBBB..','..BB....BB..','..BB....BB..','............'],
  },
  {
    id: 'devops-engineer', name: 'DevOps Engineer', category: 'infra',
    description: 'Docker, CI/CD, deployment, monitoring, infrastructure as code',
    color: 'oklch(0.58 0.14 200)', ink: 'oklch(0.32 0.10 200)',
    model: 'sonnet', icon: 'devops',
    pixelGrid: ['............','..BBBBBBBB..','..BBBBBBBB..','.BBEBBBBEBB.','.BBEBBBBEBB.','.BBBBBBBBBB.','..BBBBBBBB..','..BBBBBBBB..','..B.B..B.B..','............','............'],
  },
  {
    id: 'tech-writer', name: 'Tech Writer', category: 'docs',
    description: 'Technical documentation, API docs, README, architecture documents',
    color: 'oklch(0.58 0.12 50)', ink: 'oklch(0.35 0.10 50)',
    model: 'sonnet', icon: 'docs',
    pixelGrid: ['............','..BBBBBBBB..','..BBBBBBBB..','.BBBEBBEBBB.','.BBBEBBEBBB.','.BBBBBBBBBB.','.BBBBBBBBBB.','..BBBBBBBB..','..BB....BB..','..BB....BB..','............'],
  },
  {
    id: 'performance-optimizer', name: 'Performance Optimizer', category: 'development',
    description: 'Profiling, bottleneck analysis, bundle size, memory leaks, algorithmic optimization',
    color: 'oklch(0.60 0.16 100)', ink: 'oklch(0.33 0.12 100)',
    model: 'sonnet', icon: 'perf',
    pixelGrid: ['............','...BBBBBB...','..BBBBBBBB..','.BBEBBBBEBB.','.BBEBBBBEBB.','.BBBBBBBBBB.','..BBBBBBBB..','..B.BBBB.B..','..B.BBBB.B..','..B......B..','............'],
  },
];

// ─── Get persona prompt from installed agent or custom ───────

function getAgentPrompt(agentId) {
  // Check installed agents first
  const agentFile = path.join(AGENTS_DIR, `${agentId}.md`);
  if (fs.existsSync(agentFile)) {
    const { body } = parseFrontmatter(fs.readFileSync(agentFile, 'utf-8'));
    return body;
  }
  // Check custom personas directory
  const customFile = path.join(__dirname, '..', '..', 'personas', `${agentId}.md`);
  if (fs.existsSync(customFile)) {
    return fs.readFileSync(customFile, 'utf-8');
  }
  return '';
}

module.exports = {
  getInstalledSkills,
  getInstalledAgents,
  PRESET_TEMPLATES,
  getAgentPrompt,
  parseFrontmatter,
};

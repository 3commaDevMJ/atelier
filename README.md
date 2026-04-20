# ✦ Atelier — AI Agent Studio

<p align="center">
  <img src="assets/atelier-icon.svg" width="80" alt="Atelier" />
</p>

<p align="center">
  <b>Your Claude Code agents, visualized.</b><br/>
  Create multiple AI agents with different personas, watch them work in a pixel-art office, and manage everything from your browser.
</p>

---

## What is Atelier?

Atelier is a local desktop app that wraps **Claude Code CLI** to let you:

- **Create agents** with different personas (developer, designer, lawyer, etc.)
- **Run them in parallel** — each agent works independently
- **Chat with agents** — send tasks, see real-time streaming responses
- **Browse 180+ skills** installed in your Claude Code
- **Use 47+ agent templates** from your Claude Code installation
- **Watch the pixel office** — see your Claude Code sessions as animated pixel critters at their desks
- **Korean / English** UI toggle

All running locally. Your Claude Max/Pro subscription tokens. No API costs.

## Screenshots

### Agent Studio
Create and manage multiple agents from a single dashboard.

### Pixel Office
Watch your active Claude Code terminal sessions as animated pixel characters working at their desks. Idle sessions hang out in the lounge.

---

## Requirements

| Tool | Why |
|------|-----|
| **Node.js** 18+ | Runs the local server |
| **Claude Code CLI** | Powers the agents (`npm i -g @anthropic-ai/claude-code`) |
| **Claude account** | Max, Pro, or Team subscription for Claude Code |

## Installation

### Mac / Linux

```bash
git clone https://github.com/3comma/atelier.git
cd atelier
bash setup.sh
```

### Windows

```cmd
git clone https://github.com/3comma/atelier.git
cd atelier
setup.bat
```

### Manual

```bash
git clone https://github.com/3comma/atelier.git
cd atelier
npm install
```

## Usage

### Web version (recommended)

```bash
npm run web
```

Opens `http://localhost:3000` in your browser. Works on any OS.

### Desktop app (Electron)

```bash
npm start
```

## Pages

| URL | Description |
|-----|-------------|
| `localhost:3000` | Agent Studio — create & manage agents |
| `localhost:3000/login.html` | Login — checks Claude CLI auth |
| `localhost:3000/office.html` | Pixel Office — live visualization of all Claude Code sessions |
| `localhost:3000/animated-critter.html` | Single critter view |

## How it works

```
Browser (localhost:3000)
    ↕ fetch + WebSocket
Node.js server (Express)
    ↕ child_process.spawn
claude CLI (your local installation)
    ↕ your Claude Max/Pro auth
Claude API
```

- **No API keys needed** — uses your existing `claude login` session
- **No external servers** — everything runs on your machine
- **SQLite DB** — stored in `data/atelier.db` (auto-created)
- **Personas** — customizable in `personas/*.md`

## Project Structure

```
atelier/
├── setup.sh / setup.bat     # One-command installer
├── package.json
├── personas/                 # System prompts for each persona
│   ├── polyglot.md
│   ├── designer.md
│   └── labor.md
├── data/                     # SQLite DB (auto-created)
│   └── atelier.db
├── assets/
│   └── atelier-icon.svg
└── src/
    ├── main/                 # Backend (shared by Electron & web)
    │   ├── agent-manager.js  # Spawn/manage claude CLI processes
    │   ├── db.js             # SQLite (sql.js, no native build)
    │   ├── catalog.js        # Read installed skills & agents
    │   ├── session-watcher.js # Monitor live Claude Code sessions
    │   ├── main.js           # Electron main process
    │   └── preload.js        # Electron IPC bridge
    ├── web/                  # Web server
    │   ├── server.js         # Express + WebSocket
    │   └── electron-mock.js  # Bridges agent-manager to WebSocket
    └── ui/                   # Frontend (HTML + React via Babel)
        ├── index.html        # Agent Studio dashboard
        ├── login.html        # Auth check page
        ├── office.html       # Pixel office visualization
        ├── agent-detail.html # Full-screen agent chat
        ├── animated-critter.html # Critter card view
        ├── web-bridge.js     # fetch/WS bridge (replaces Electron IPC)
        ├── i18n.js           # Korean/English translations
        └── critter-animation.js # Pixel art animation frames
```

## Creating Custom Agents

### From the UI

1. Click **"+ Summon Agent"**
2. Go to **Custom** tab
3. Enter name + system prompt
4. Click create

### From file

Create a markdown file in `personas/`:

```markdown
# personas/my-agent.md

You are a specialist in [your domain].
You help with [specific tasks].
You always [behavioral guidelines].
```

## FAQ

**Q: Does this use my Claude Max tokens?**
A: Yes. It runs `claude --print` which uses your existing subscription.

**Q: Can I use API keys instead?**
A: Currently only Claude CLI auth is supported.

**Q: Can multiple people use one server?**
A: No. Each person needs their own installation with their own Claude login.

**Q: What's the pixel office?**
A: It reads your `~/.claude/projects/*.jsonl` session files to detect active Claude Code sessions and visualizes them as animated pixel characters.

## License

MIT

---

Built with Claude Code ✦

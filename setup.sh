#!/bin/bash
set -e

echo ""
echo "  ✺  Atelier — Agent Studio Setup"
echo "  ─────────────────────────────────"
echo ""

# Check Node.js
if ! command -v node &> /dev/null; then
  echo "  ✗ Node.js not found. Install it first:"
  echo "    brew install node"
  exit 1
fi
echo "  ✓ Node.js $(node -v)"

# Check Claude CLI
if ! command -v claude &> /dev/null; then
  echo "  ✗ Claude CLI not found. Install it first:"
  echo "    npm install -g @anthropic-ai/claude-code"
  exit 1
fi
echo "  ✓ Claude CLI found"

# Check if authenticated
if claude --print "echo ok" &> /dev/null; then
  echo "  ✓ Claude authenticated"
else
  echo "  ⚠ Claude not authenticated. Run 'claude login' after setup."
fi

# Create data directory
mkdir -p data
echo "  ✓ Data directory ready"

# Install dependencies
echo ""
echo "  Installing dependencies..."
npm install --no-fund --no-audit 2>&1 | tail -1
echo "  ✓ Dependencies installed"

echo ""
echo "  ─────────────────────────────────"
echo "  ✺  Setup complete!"
echo ""
echo "  Start Atelier:"
echo "    cd ~/atelier && npm start"
echo ""
echo "  Or in development mode:"
echo "    cd ~/atelier && npm run dev"
echo ""

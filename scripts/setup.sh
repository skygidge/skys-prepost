#!/bin/bash
set -e

echo "╔═══════════════════════════════════════╗"
echo "║     Sky's PrePost — Setup Script      ║"
echo "╚═══════════════════════════════════════╝"
echo ""

PROJECT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
cd "$PROJECT_DIR"

# ── Check Homebrew ──
if ! command -v brew &>/dev/null; then
  echo "❌ Homebrew not found. Install from https://brew.sh"
  exit 1
fi
echo "✓ Homebrew found"

# ── System Dependencies ──
DEPS=("yt-dlp" "ffmpeg")
for dep in "${DEPS[@]}"; do
  if command -v "$dep" &>/dev/null; then
    echo "✓ $dep installed: $($dep --version 2>/dev/null | head -1)"
  else
    echo "→ Installing $dep..."
    brew install "$dep"
    echo "✓ $dep installed"
  fi
done

# ── Whisper.cpp ──
if command -v whisper-cpp &>/dev/null; then
  echo "✓ whisper-cpp installed"
elif command -v whisper &>/dev/null; then
  echo "✓ whisper found (alternate binary name)"
else
  echo "→ Installing whisper-cpp..."
  brew install whisper-cpp || echo "⚠ whisper-cpp install failed — transcription will fall back to yt-dlp captions only"
fi

# ── Node.js ──
if ! command -v node &>/dev/null; then
  echo "❌ Node.js not found. Install via: brew install node"
  exit 1
fi
echo "✓ Node.js $(node --version)"

# ── npm install ──
echo ""
echo "→ Installing npm dependencies..."
npm install
echo "✓ Dependencies installed"

# ── Campaigns symlink ──
echo ""
CAMPAIGNS_LINK="$PROJECT_DIR/campaigns"
if [ -L "$CAMPAIGNS_LINK" ]; then
  echo "✓ campaigns symlink exists → $(readlink "$CAMPAIGNS_LINK")"
elif [ -d "$CAMPAIGNS_LINK" ]; then
  echo "⚠ campaigns/ is a regular directory, not a symlink"
  echo "  If you want to use an Obsidian vault, remove it and re-run setup"
else
  echo "Where are your campaign JSON files stored?"
  echo "  Default: /Users/sky/Desktop/CLAUDE/Projects/Work/Campaigns"
  read -rp "  Path (or press Enter for default): " VAULT_PATH
  VAULT_PATH="${VAULT_PATH:-/Users/sky/Desktop/CLAUDE/Projects/Work/Campaigns}"

  if [ -d "$VAULT_PATH" ]; then
    ln -s "$VAULT_PATH" "$CAMPAIGNS_LINK"
    echo "✓ Symlink created: campaigns → $VAULT_PATH"
  else
    echo "⚠ Path not found: $VAULT_PATH"
    echo "  Creating directory and symlink..."
    mkdir -p "$VAULT_PATH"
    ln -s "$VAULT_PATH" "$CAMPAIGNS_LINK"
    echo "✓ Created and linked"
  fi
fi

# ── .env file ──
echo ""
ENV_FILE="$PROJECT_DIR/.env"
if [ -f "$ENV_FILE" ]; then
  echo "✓ .env file exists"
  if grep -q "ANTHROPIC_API_KEY" "$ENV_FILE"; then
    echo "✓ ANTHROPIC_API_KEY is set"
  else
    echo "⚠ ANTHROPIC_API_KEY not found in .env"
    read -rp "  Enter your Anthropic API key (or press Enter to skip): " API_KEY
    if [ -n "$API_KEY" ]; then
      echo "ANTHROPIC_API_KEY=$API_KEY" >> "$ENV_FILE"
      echo "✓ API key saved"
    fi
  fi
else
  echo "→ Creating .env file..."
  read -rp "  Enter your Anthropic API key: " API_KEY
  if [ -n "$API_KEY" ]; then
    echo "ANTHROPIC_API_KEY=$API_KEY" > "$ENV_FILE"
    echo "✓ .env created with API key"
  else
    echo "ANTHROPIC_API_KEY=" > "$ENV_FILE"
    echo "⚠ .env created but API key is empty — set it before running"
  fi
fi

# ── Create data directory ──
mkdir -p "$PROJECT_DIR/data"
mkdir -p "$PROJECT_DIR/server/tmp"
echo "✓ Data directories ready"

# ── Verification ──
echo ""
echo "╔═══════════════════════════════════════╗"
echo "║          Setup Complete               ║"
echo "╠═══════════════════════════════════════╣"
echo "║  Start the dev server:                ║"
echo "║    npm run dev                        ║"
echo "║                                       ║"
echo "║  Or start production:                 ║"
echo "║    npm run build && npm start         ║"
echo "╚═══════════════════════════════════════╝"

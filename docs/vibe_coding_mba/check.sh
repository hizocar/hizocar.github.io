#!/usr/bin/env bash
# Vibe Coding for Business Leaders · laptop checker (Mac / Linux).
# Read-only: it installs nothing and changes nothing. It only looks and prints what to fix.
# Usage: curl -fsSL https://hizocar.github.io/vibe_coding_mba/check.sh | bash

OK=0; BAD=0
ok()  { printf '  \342\234\223  %s\n' "$1"; OK=$((OK+1)); }
bad() { printf '  \342\234\227  %s\n       Fix: %s\n' "$1" "$2"; BAD=$((BAD+1)); }

echo ""
echo "Checking your laptop for Day 1 ..."
echo ""

# 1. VS Code command
if command -v code >/dev/null 2>&1; then
  ok "VS Code command 'code' ($(code --version 2>/dev/null | head -n 1))"
else
  bad "VS Code command 'code' not found" "open VS Code, press Cmd+Shift+P, type 'Shell Command: Install code command in PATH', press Enter."
fi

# 2. Git and the Git email
if command -v git >/dev/null 2>&1 && git --version >/dev/null 2>&1; then
  ok "Git ($(git --version 2>/dev/null))"
  EMAIL="$(git config --global user.email 2>/dev/null)"
  if [ -n "$EMAIL" ]; then
    ok "Git email: $EMAIL (it must be the email of your GitHub account)"
  else
    bad "Git email not set" "git config --global user.email \"the-email-of-your-github-account\""
  fi
else
  bad "Git not found" "run: xcode-select --install   and accept the window that opens."
fi

# 3. Node.js 22 or higher
if command -v node >/dev/null 2>&1; then
  NV="$(node -v 2>/dev/null)"
  MAJOR="$(printf '%s' "$NV" | sed 's/^v//' | cut -d. -f1)"
  if [ -n "$MAJOR" ] && [ "$MAJOR" -ge 22 ] 2>/dev/null; then
    ok "Node.js $NV"
  else
    bad "Node.js $NV is older than 22" "install the LTS version from https://nodejs.org, then close and reopen VS Code."
  fi
else
  bad "Node.js not found" "install the LTS version from https://nodejs.org, then close and reopen VS Code."
fi

# 4. Claude Code
if command -v claude >/dev/null 2>&1; then
  ok "Claude Code ($(claude --version 2>/dev/null | head -n 1))"
elif [ -x "$HOME/.local/bin/claude" ]; then
  bad "Claude Code is installed in ~/.local/bin but the terminal cannot see it" "run:  echo 'export PATH=\"\$HOME/.local/bin:\$PATH\"' >> ~/.zshrc   then close and reopen the terminal."
else
  bad "Claude Code not found" "run:  curl -fsSL https://claude.ai/install.sh | bash   then close and reopen the terminal."
fi

# 5. Where projects live
if [ -d "$HOME/Proyectos" ]; then
  ok "Folder ~/Proyectos exists"
else
  bad "Folder ~/Proyectos not found" "run:  mkdir -p ~/Proyectos"
fi

echo ""
if [ "$BAD" -eq 0 ]; then
  echo "All $OK checks passed. Next: the dress rehearsal in the setup guide."
else
  echo "$BAD to fix. Apply each fix, close and reopen the terminal, and run the checker again."
fi
echo "Setup guide: https://hizocar.github.io/vibe_coding_mba/setup.html"
echo ""

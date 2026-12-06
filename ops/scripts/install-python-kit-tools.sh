#!/bin/bash
# Install the Python starter kit's tools on this Mac (FR64, M37)
# Installs uv via Homebrew (only if absent), then pinned pytest, pyright, ruff and behave
# as uv tools (only when that exact version is absent), then warms the uv cache by syncing
# a temp copy of kits/python/ so creating a project later downloads nothing new.
# Idempotent; needs network on the first run. Never uses sudo or edits shell profiles.

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
KIT_DIR="$REPO_ROOT/kits/python"
BREW="/opt/homebrew/bin/brew"

# Pinned versions: keep identical to kits/python/pyproject.toml [dependency-groups].
TOOLS=(pytest==9.1.1 pyright==1.1.414 ruff==0.16.10 behave==1.3.3)

export PATH="/opt/homebrew/bin:$HOME/.local/bin:$PATH"

if [[ ! -f "$KIT_DIR/pyproject.toml" ]]; then
  echo "Error: Python kit not found: $KIT_DIR"
  exit 1
fi

if command -v uv >/dev/null 2>&1; then
  echo "uv already installed: $(uv --version)"
else
  if [[ ! -x "$BREW" ]]; then
    echo "Error: Homebrew not found at $BREW"
    exit 1
  fi
  echo "Installing uv with Homebrew"
  "$BREW" install uv
fi

for spec in "${TOOLS[@]}"; do
  name="${spec%%==*}"
  ver="${spec##*==}"
  if uv tool list 2>/dev/null | grep -qx "$name v$ver"; then
    echo "$spec already installed"
  else
    echo "Installing $spec"
    uv tool install "$spec"
  fi
done

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
cp -R "$KIT_DIR/." "$TMP/"
echo "Warming uv cache from the kit"
(cd "$TMP" && uv sync --quiet && uv run pyright --version >/dev/null && uv run pyright >/dev/null)

echo "Installed versions:"
echo "  $(uv --version)"
uv tool list | grep -E '^(pytest|pyright|ruff|behave) v'
exit 0

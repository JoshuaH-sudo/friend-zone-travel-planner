#!/usr/bin/env bash
# Claude Code PreToolUse hook for Edit|Write|MultiEdit|NotebookEdit.
# Blocks a file change outside openspec/ until the current branch has added or
# changed a proposal under openspec/changes/ (compared with main).
# Exit 0 = allow, exit 2 = block (stderr is shown to the agent).
# Set OPENSPEC_GUARD=off to turn the guard off for a session.

[ "${OPENSPEC_GUARD:-on}" = "off" ] && exit 0

input="$(cat)"
if command -v jq >/dev/null 2>&1; then
  file="$(printf '%s' "$input" | jq -r '.tool_input.file_path // .tool_input.notebook_path // empty' 2>/dev/null)"
else
  file="$(printf '%s' "$input" | sed -n 's/.*"\(file_path\|notebook_path\)"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\2/p' | head -n1)"
fi
[ -n "$file" ] || exit 0

root="${CLAUDE_PROJECT_DIR:-$(git rev-parse --show-toplevel 2>/dev/null)}"
[ -n "$root" ] || exit 0
cd "$root" || exit 0

# Make the path relative to the repo root.
case "$file" in
  "$root"/*) rel="${file#"$root"/}" ;;
  /*) exit 0 ;;            # outside the repo
  *) rel="$file" ;;
esac

case "$rel" in
  openspec/*) exit 0 ;;    # writing the proposal itself is always allowed
esac

base=""
for ref in origin/main main; do
  if git rev-parse --verify -q "$ref" >/dev/null; then
    base="$(git merge-base HEAD "$ref" 2>/dev/null)" && break
  fi
done
[ -n "$base" ] || exit 0   # no main to compare with: do not block

if { git diff --name-only "$base" -- openspec/changes; git ls-files --others --exclude-standard -- openspec/changes; } \
  | grep -v '^openspec/changes/archive/' | grep -q .; then
  exit 0
fi

cat >&2 <<'TEXT'
Blocked: no OpenSpec proposal on this branch.
Write one under openspec/changes/<change-id>/ (proposal.md, design.md, tasks.md, specs/<capability>/spec.md), then stop and ask a person to review it before changing code.
TEXT
exit 2

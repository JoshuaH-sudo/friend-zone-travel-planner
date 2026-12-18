#!/usr/bin/env bash
# Claude Code SessionStart hook: adds the OpenSpec proposal-first rule to the
# session's context. Always exits 0 so a session can always start.

root="${CLAUDE_PROJECT_DIR:-$(git rev-parse --show-toplevel 2>/dev/null || pwd)}"
changes_dir="$root/openspec/changes"

cat <<'TEXT'
OpenSpec rule for this repo:
- Before changing any code, write an OpenSpec proposal in openspec/changes/<change-id>/ (proposal.md, design.md, tasks.md, specs/<capability>/spec.md).
- After writing the proposal, stop and ask a person to review it. Do not implement until they approve.
- If an active change below already covers the work and was approved, implement that one instead of starting a new proposal.
- File edits outside openspec/ are blocked until this branch adds or changes a proposal.
TEXT

echo
echo "Active changes:"
found=0
if [ -d "$changes_dir" ]; then
  for d in "$changes_dir"/*/; do
    [ -d "$d" ] || continue
    name="$(basename "$d")"
    [ "$name" = "archive" ] && continue
    echo "- $name"
    found=1
  done
fi
[ "$found" = 1 ] || echo "- (none)"
exit 0

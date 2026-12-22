#!/usr/bin/env bash
# Claude Code PostToolUse hook for Bash.
# After a session opens a PR (`gh pr create`) or marks one ready (`gh pr ready`),
# tells it to run /simplify and /code-review --fix on the branch and push the
# fixes, so the claude-pr-review CI workflow has little left to change.
# See openspec/changes/add-local-pr-review-hook.
#
# Exit 0 = nothing to do. Exit 2 = stderr is shown to Claude as feedback (the
# gh command has already run; nothing is undone).
# Set CLAUDE_PR_REVIEW_HOOK=off to turn it off for a session.
# CLAUDE_PR_REVIEW_STATE_DIR overrides where the "last reviewed" markers live
# (default: <git dir>/claude-pr-review), mainly for tests.

[ "${CLAUDE_PR_REVIEW_HOOK:-on}" = "off" ] && exit 0
[ "${GITHUB_ACTIONS:-}" = "true" ] && exit 0

input="$(cat)"
if command -v jq >/dev/null 2>&1; then
  cmd="$(printf '%s' "$input" | jq -r '.tool_input.command // empty' 2>/dev/null)"
else
  # Fallback: raw JSON string with escapes left in. Good enough to match on.
  cmd="$(printf '%s' "$input" | sed -n 's/.*"command"[[:space:]]*:[[:space:]]*"\(.*\)".*/\1/p' | head -n1)"
  cmd="${cmd//\\n/$'\n'}"
  cmd="${cmd//\\\"/\"}"
fi
[ -n "$cmd" ] || exit 0

# Drop text that isn't a command: heredoc bodies, then quoted strings. This way
# a PR body or commit message that mentions `gh pr create` doesn't match.
stripped="$(printf '%s\n' "$cmd" | awk '
  tag != "" { if ($0 ~ "^[[:space:]]*" tag "[[:space:]]*\\)?[[:space:]]*\"?[[:space:]]*$") tag = ""; next }
  {
    line = $0
    if (match(line, /<<-?[[:space:]]*["\x27]?[A-Za-z_][A-Za-z0-9_]*/)) {
      t = substr(line, RSTART, RLENGTH); gsub(/^<<-?[[:space:]]*["\x27]?/, "", t); tag = t
      line = substr(line, 1, RSTART - 1)
    }
    print line
  }' | sed -E "s/'[^']*'//g; s/\"([^\"\\\\]|\\\\.)*\"//g")"

# Check each command on its own (split on ; & | and newlines): fire on
# `gh pr create`, or `gh pr ready` without --undo, optionally after env
# assignments, `(`, `$(` or `VAR=$(`. Not detected: a call inside a quoted
# string such as `url="$(gh pr create)"`; agents run gh directly.
fire=0
while IFS= read -r seg; do
  seg="$(sed -E 's/^[[:space:]]*[A-Za-z_][A-Za-z0-9_]*=\$\(//; s/^[[:space:](]*(\$\()?[[:space:]]*//; s/^([A-Za-z_][A-Za-z0-9_]*=[^[:space:]]*[[:space:]]+)*//' <<<"$seg")"
  if grep -qE '^gh[[:space:]]+pr[[:space:]]+create([[:space:]]|$)' <<<"$seg"; then fire=1; break; fi
  if grep -qE '^gh[[:space:]]+pr[[:space:]]+ready([[:space:]]|$)' <<<"$seg" && ! grep -qE -- '--undo' <<<"$seg"; then fire=1; break; fi
done < <(tr ';&|' '\n' <<<"$stripped")
[ "$fire" = 1 ] || exit 0

root="${CLAUDE_PROJECT_DIR:-$(git rev-parse --show-toplevel 2>/dev/null)}"
[ -n "$root" ] && cd "$root" 2>/dev/null || exit 0
git_dir="$(git rev-parse --absolute-git-dir 2>/dev/null)" || exit 0
head="$(git rev-parse HEAD 2>/dev/null)" || exit 0
branch="$(git branch --show-current 2>/dev/null)"
[ -n "$branch" ] || exit 0

# Skip if everything since the last local review is review-fix commits.
marker="${CLAUDE_PR_REVIEW_STATE_DIR:-$git_dir/claude-pr-review}/${branch//\//__}"
if [ -f "$marker" ]; then
  last="$(cat "$marker")"
  if git cat-file -e "$last^{commit}" 2>/dev/null; then
    subjects="$(git log --format=%s "$last..$head")"
    if [ -z "$(grep -vxE 'chore: apply /simplify review|fix: apply /code-review findings' <<<"$subjects" | sed '/^$/d')" ]; then
      exit 0
    fi
  fi
fi
mkdir -p "$(dirname "$marker")" && printf '%s\n' "$head" >"$marker"

cat >&2 <<'TEXT'
A PR was just opened or marked ready. Before you finish, run the same review passes as the claude-pr-review CI workflow, so they find nothing left to fix:

1. Find the PR's base branch (`gh pr view --json baseRefName`, usually `main`) and `git fetch` it.
2. Use the Skill tool to run `simplify` on the changes in `git diff origin/<base>...HEAD`, and apply the fixes. Follow AGENTS.md: reuse existing code.
3. Then use the Skill tool to run `code-review` with args `medium --fix`, on the branch as it is now. Fix only findings you are confident are real bugs.
4. After each pass, run `bun run test:unit`, and `bun run lint` if it also works on the base branch (it is currently broken on main). Revert any fix that breaks them.
5. Commit each pass's fixes separately as `chore: apply /simplify review` and `fix: apply /code-review findings`, then `git push`. Skip a commit if that pass changed nothing.
6. Tell the user in one or two lines what each pass changed, or that nothing needed changing.

Don't open another PR, and don't mark a draft PR ready. Call the skills through the Skill tool, not as slash commands.
TEXT
exit 2

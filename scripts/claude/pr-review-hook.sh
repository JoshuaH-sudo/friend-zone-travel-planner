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

# Runs after every Bash call, so bail out cheaply (builtins only) unless the
# raw input mentions `gh` and `pr`.
IFS= read -r -d '' input || true
[[ $input == *gh*pr* ]] || exit 0
command -v jq >/dev/null 2>&1 || exit 0
cmd="$(jq -r '.tool_input.command // empty' <<<"$input" 2>/dev/null)"
[ -n "$cmd" ] || exit 0

# Drop text that isn't a command: heredoc bodies and quoted strings. This way
# a PR body or commit message that mentions `gh pr create` doesn't match.
# One left-to-right pass, so quote state carries across lines and an
# apostrophe inside "..." doesn't open a single-quoted string. `<<<` is a
# here-string, not a heredoc.
stripped="$(printf '%s\n' "$cmd" | awk -v sq="'" '
  BEGIN { hd = "^<<-?[ \t]*[\"" sq "]?[A-Za-z_][A-Za-z0-9_]*[\"" sq "]?" }
  {
    line = $0
    if (tag != "") {
      if (line !~ "^[[:space:]]*" tag "[[:space:]]*\\)?[[:space:]]*\"?[[:space:]]*$") next
      sub("^[[:space:]]*" tag, "", line); tag = ""
    }
    out = ""; n = length(line)
    for (i = 1; i <= n; i++) {
      c = substr(line, i, 1)
      if (q == sq) { if (c == sq) q = ""; continue }
      if (q != "" || c != "<") {
        if (c == "\\") { if (q == "") out = out substr(line, i, 2); i++; continue }
        if (q == "\"") { if (c == "\"") q = ""; else if (c == "<" && match(substr(line, i), hd)) { pend = substr(line, i, RLENGTH); i += RLENGTH - 1 }; continue }
        if (c == sq || c == "\"") { q = c; continue }
        if (c == "#" && (i == 1 || substr(line, i - 1, 1) ~ /[[:space:];&|(]/)) break

        out = out c; continue
      }
      if (substr(line, i, 3) == "<<<") { out = out "<<<"; i += 2; continue }
      if (match(substr(line, i), hd)) { pend = substr(line, i, RLENGTH); i += RLENGTH - 1; continue }
      out = out c
    }
    if (pend != "") { gsub("^<<-?[ \t]*[\"" sq "]?|[\"" sq "]$", "", pend); tag = pend; pend = "" }
    print out
  }')"

# Check each command on its own (split on ; & | and newlines): fire on
# `gh pr create`, or `gh pr ready` without --undo, optionally after env
# assignments, `(`, `$(` or `VAR=$(`. Not detected: a call inside a quoted
# string such as `url="$(gh pr create)"`; agents run gh directly.
tr ';&|' '\n' <<<"$stripped" \
  | sed -E 's/^[[:space:]]*[A-Za-z_][A-Za-z0-9_]*=\$\(//; s/^[[:space:](]*(\$\()?[[:space:]]*//; s/^((then|do|else|!|\{)[[:space:]]+)+//; s/^([A-Za-z_][A-Za-z0-9_]*=[^[:space:]]*[[:space:]]+)*//' \
  | grep -E '^gh[[:space:]]+((-R|--repo)[[:space:]=]+[^[:space:]]+[[:space:]]+)?pr[[:space:]]+(create|ready)([[:space:]]|$)' \
  | grep -qvE 'pr[[:space:]]+ready([[:space:]].*)?[[:space:]]--undo([[:space:]=]|$)' || exit 0

# Use the directory the command ran in (it may have cd'd into another
# worktree), falling back to the project dir.
cwd="$(jq -r '.cwd // empty' <<<"$input" 2>/dev/null)"
cd "${cwd:-${CLAUDE_PROJECT_DIR:-.}}" 2>/dev/null || exit 0
git_dir="$(git rev-parse --absolute-git-dir 2>/dev/null)" || exit 0
head="$(git rev-parse HEAD 2>/dev/null)" || exit 0
branch="$(git branch --show-current 2>/dev/null)"
[ -n "$branch" ] || exit 0

# Skip if everything since the last local review is review-fix commits.
# Keep these subjects in step with .github/workflows/claude-pr-review.yml.
marker="${CLAUDE_PR_REVIEW_STATE_DIR:-$git_dir/claude-pr-review}/${branch//\//__}"
[ -f "$marker" ] && last="$(cat "$marker")" && git cat-file -e "$last^{commit}" 2>/dev/null \
  && ! git log --format=%s "$last..$head" | grep -qvxE 'chore: apply /simplify review|fix: apply /code-review findings' \
  && exit 0
mkdir -p "$(dirname "$marker")" && printf '%s\n' "$head" >"$marker"

# Mirrors the review rules in the claude-pr-review workflow prompts.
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

#!/usr/bin/env bash
# Claude Code PostToolUse hook for Bash.
# After a session opens a PR (`gh pr create`) or marks one ready (`gh pr ready`),
# tells it to run /simplify and /code-review --fix on the branch and push the
# fixes. This is the repo's only automatic review (there is no CI review).
# See openspec/changes/add-local-pr-review-hook.
#
# Then it records the result (--done) and runs scripts/claude/pr-merge.sh.
#
# Exit 0 = nothing to do. Exit 2 = stderr is shown to Claude as feedback (the
# gh command has already run; nothing is undone).
# Set CLAUDE_PR_REVIEW_HOOK=off to turn it off for a session.
# CLAUDE_PR_REVIEW_STATE_DIR overrides where the "last reviewed" markers live
# (default: <git dir>/claude-pr-review), mainly for tests.

# Marker for "this commit was reviewed locally": <state dir>/<branch>.
# Fails outside a git repo or on a detached HEAD.
marker_path() {
  local git_dir branch
  git_dir="$(git rev-parse --absolute-git-dir 2>/dev/null)" || return 1
  branch="$(git branch --show-current 2>/dev/null)"
  [ -n "$branch" ] || return 1
  printf '%s\n' "${CLAUDE_PR_REVIEW_STATE_DIR:-$git_dir/claude-pr-review}/${branch//\//__}"
}

# True if the marker's review covers HEAD: every commit since the reviewed one
# is a review-fix commit (the subjects the instructions below ask for).
reviewed() {
  local marker="$1" last
  [ -f "$marker" ] && last="$(head -n1 "$marker")" && git cat-file -e "$last^{commit}" 2>/dev/null \
    && ! git log --format=%s "$last..HEAD" | grep -qvxE 'chore: apply /simplify review|fix: apply /code-review findings'
}

case "${1:-}" in
  # `--done [--unresolved <n>] [--hold <reason>]...`: the session ran both
  # passes and pushed. Record HEAD and the result for scripts/claude/pr-merge.sh.
  # Written only here, not when the hook fires, so an interrupted session gets
  # asked again. Without --unresolved the review counts as not clean.
  --done)
    shift
    marker="$(marker_path)" || exit 0
    lines="$(git rev-parse HEAD)" || exit 1
    while [ $# -gt 0 ]; do
      case "$1" in
        --unresolved) [[ ${2:-} =~ ^[0-9]+$ ]] || { echo "--unresolved needs a number" >&2; exit 1; }
          lines+=$'\n'"unresolved=$2"; shift 2 ;;
        --hold) [ -n "${2:-}" ] || { echo "--hold needs a reason" >&2; exit 1; }
          lines+=$'\n'"hold=${2//$'\n'/ }"; shift 2 ;;
        *) echo "unknown option: $1" >&2; exit 1 ;;
      esac
    done
    mkdir -p "$(dirname "$marker")" && printf '%s\n' "$lines" >"$marker"
    exit 0 ;;
  # `--marker`: print the marker path if its review covers HEAD; else exit 1.
  --marker)
    marker="$(marker_path)" && reviewed "$marker" && printf '%s\n' "$marker"
    exit ;;
esac

[ "${CLAUDE_PR_REVIEW_HOOK:-on}" = "off" ] && exit 0
[ "${GITHUB_ACTIONS:-}" = "true" ] && exit 0

# Runs after every Bash call, so bail out cheaply (builtins only) unless the
# raw input has `gh`, whitespace, ..., `pr`, whitespace.
IFS= read -r -d '' input || true
[[ $input == *gh[[:space:]]*pr[[:space:]]* ]] || exit 0
command -v jq >/dev/null 2>&1 || exit 0
# One jq call: the cwd on the first line, then the (possibly multi-line) command.
fields="$(jq -r '(.cwd // "") + "\n" + (.tool_input.command // "")' <<<"$input" 2>/dev/null)" || exit 0
cwd="${fields%%$'\n'*}"
cmd="${fields#*$'\n'}"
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
# assignments, `(`, `$(`, `VAR=$(`, shell keywords or env/command/exec/time/nohup. Not detected: a call inside a quoted
# string such as `url="$(gh pr create)"`, or behind sudo or backticks; agents
# run gh directly. `--help`, `-h` and `--dry-run` don't count.
tr ';&|' '\n' <<<"$stripped" \
  | sed -E 's/^[[:space:]]*[A-Za-z_][A-Za-z0-9_]*=\$\(//; s/^[[:space:](]*(\$\()?[[:space:]]*//; s/^((then|do|else|!|\{|env|command|exec|time|nohup)[[:space:]]+)+//; s/^([A-Za-z_][A-Za-z0-9_]*=[^[:space:]]*[[:space:]]+)*//' \
  | grep -E '^gh[[:space:]]+((-R|--repo)[[:space:]=]+[^[:space:]]+[[:space:]]+)?pr[[:space:]]+(create|ready)([[:space:]]|$)' \
  | grep -qvE 'pr[[:space:]]+ready([[:space:]].*)?[[:space:]]--undo([[:space:]=]|$)|[[:space:]](--help|-h|--dry-run)([[:space:]=]|$)' || exit 0

# Use the directory the command ran in (it may have cd'd into another
# worktree), falling back to the project dir.
cd "${cwd:-${CLAUDE_PROJECT_DIR:-.}}" 2>/dev/null || exit 0
git rev-parse -q --verify HEAD >/dev/null || exit 0
marker="$(marker_path)" || exit 0

# Already reviewed: only the merge step is left (e.g. a draft marked ready).
if reviewed "$marker"; then
  cat >&2 <<'TEXT'
This branch was already reviewed (/simplify and /code-review). Don't review it again. Run `"$(git rev-parse --show-toplevel)"/scripts/claude/pr-merge.sh` in the repo, in the background (Bash `run_in_background: true`; it can wait up to 20 minutes, longer than a foreground command may run), and tell the user what it did: merged, held for the owner, or why it stopped.
TEXT
  exit 2
fi

cat >&2 <<'TEXT'
A PR was just opened or marked ready. Before you finish, review the branch once (this is the only automatic review; there is none in CI):

1. Find the PR's base branch (`gh pr view --json baseRefName`, usually `main`) and `git fetch` it.
2. Use the Skill tool to run `simplify` on the changes in `git diff origin/<base>...HEAD`, and apply the fixes. Follow AGENTS.md: reuse existing code.
3. Then use the Skill tool to run `code-review` with args `medium --fix`, on the branch as it is now. Fix only findings you are confident are real bugs.
4. After each pass, run `bun run test:unit`, and `bun run lint` if it also works on the base branch (it is currently broken on main). Revert any fix that breaks them.
5. Commit each pass's fixes separately as `chore: apply /simplify review` and `fix: apply /code-review findings`, then `git push`. Skip a commit if that pass changed nothing.
6. Record the review: `"$(git rev-parse --show-toplevel)"/scripts/claude/pr-review-hook.sh --done --unresolved <n> [--hold "<reason>"]...`
   - `--unresolved`: real bugs (severity important) you didn't fix, or whose fix you reverted. Nits and pre-existing issues don't count.
   - `--hold`: one sentence per rule that applies, naming the file. The owner must merge PRs that:
     a. add a migration that drops or renames data (RxDB schema version or migrationStrategies changes, SQL DROP/RENAME/TRUNCATE, or deleting or renaming keys in stored data);
     b. have irreversible effects (sending messages, deleting or overwriting user or external data, publishing, paying, one-way infrastructure or settings changes);
     c. have no verified rollback (reverting the merge wouldn't fully restore the previous behaviour and data).
     When unsure, add a --hold.
7. Run `"$(git rev-parse --show-toplevel)"/scripts/claude/pr-merge.sh` in the background (Bash `run_in_background: true`): it can wait up to 20 minutes for checks, longer than a foreground command may run. If the PR is ready and clean, it waits for the other checks and squash-merges it; otherwise it says why and comments on the PR.
8. Tell the user in one or two lines what each pass changed, and what pr-merge.sh did.

Don't open another PR, and don't mark a draft PR ready. Call the skills through the Skill tool, not as slash commands.
TEXT
exit 2

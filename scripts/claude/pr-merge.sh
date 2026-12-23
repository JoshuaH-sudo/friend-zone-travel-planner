#!/usr/bin/env bash
# Auto-merge for the current branch's PR, run by a Claude Code session after
# its /simplify + /code-review pass (see scripts/claude/pr-review-hook.sh and
# openspec/changes/add-local-pr-review-hook, design 5).
#
# Squash-merges the PR only when:
#   1. it is open and not a draft,
#   2. a review is recorded for its head commit (pr-review-hook.sh --done),
#   3. that review left 0 unfixed real bugs,
#   4. no owner-approval rule applies (the session's --hold reasons plus a
#      deterministic diff check), and
#   5. every other check on the head commit has passed.
# Otherwise it doesn't merge, says why, and (except for drafts) comments on
# the PR. Anything missing or failing means "don't merge".
#
# Env: DRY_RUN=1 prints label/comment/merge commands instead of running them.
#      PR_MERGE_TIMEOUT_SECONDS (default 1200) caps the wait for checks.

set -uo pipefail

APPROVAL_LABEL="needs-owner-approval"
: "${DRY_RUN:=0}"
: "${PR_MERGE_TIMEOUT_SECONDS:=1200}"
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

run() { if [ "$DRY_RUN" = "1" ]; then echo "[dry-run] $*"; else "$@"; fi; }
say() { echo "pr-merge: $*"; }

pr=""
stop() {
  say "not merging: $1"
  [ -n "$pr" ] && run gh pr comment "$pr" --body "**Auto-merge skipped.** $1"
  exit 0
}

# Added and removed lines of one file in a diff range, without the headers.
changed_lines() { git diff "$1" -- "$2" | grep -E '^[-+]' | grep -vE '^(\+\+\+|---) '; }

# Deterministic backstop for the owner-approval rules. One reason per line.
risk_reasons() {
  local range="$1" diff schema_diff db_diff changed_files
  # Captured first and matched with <<<: piping into `grep -q` under pipefail
  # can SIGPIPE git and turn a match into "no risk". If the diff can't be
  # computed, hold the PR rather than reporting "no risk".
  diff="$(git diff "$range" -- . ':(exclude)openspec/**' ':(exclude)*.md')" \
    || { echo "Couldn't compute the diff to check for risky changes (no verified rollback)."; return; }
  schema_diff="$(changed_lines "$range" 'lib/rxdb-schema.ts')"
  db_diff="$(changed_lines "$range" 'lib/rxdb-database.ts')"
  changed_files="$(git diff --name-only --diff-filter=AM "$range")" \
    || { echo "Couldn't list the changed files to check for risky changes (no verified rollback)."; return; }

  # RxDB migrations run once, in each user's browser, and can't be undone by
  # reverting the code: a schema version bump has no verified rollback.
  if grep -qE '^[-+][[:space:]]*version:[[:space:]]*[0-9]+' <<<"$schema_diff"; then
    echo "An RxDB schema version changes in \`lib/rxdb-schema.ts\`. Its migration runs once in each user's browser, and reverting the code doesn't undo it (no verified rollback)."
  fi
  if grep -qE 'migrationStrategies|^[-+][[:space:]]*[0-9]+:[[:space:]]*(async[[:space:]]*)?\(' <<<"$db_diff"; then
    echo "RxDB \`migrationStrategies\` change in \`lib/rxdb-database.ts\`. Migrations can drop or rename stored fields and can't be rolled back by a revert."
  fi
  if grep -qiE '^\+.*\b(drop[[:space:]]+(table|column|schema|database|index)|rename[[:space:]]+(column|to)|truncate[[:space:]]+table|alter[[:space:]]+table.*[[:space:]]drop)\b' <<<"$diff"; then
    echo "The diff adds SQL that drops, truncates or renames data."
  fi
  if grep -qiE '(^|/)(migrations?|supabase)/' <<<"$changed_files"; then
    echo "The PR adds or changes files in a migrations directory."
  fi
}

# `pr-merge.sh --risk <a>..<b>`: print only the risk reasons for a range.
if [ "${1:-}" = "--risk" ]; then
  risk_reasons "${2:?usage: pr-merge.sh --risk <range>}"
  exit 0
fi

for tool in gh jq git; do
  command -v "$tool" >/dev/null 2>&1 || stop "\`$tool\` isn't installed."
done

# 1. PR state.
IFS=$'\t' read -r pr state draft head_sha base branch < <(gh pr view --json number,state,isDraft,headRefOid,baseRefName,headRefName \
  --jq '[.number, .state, .isDraft, .headRefOid, .baseRefName, .headRefName] | @tsv' 2>/dev/null)
[ -n "${pr:-}" ] || stop "Couldn't find an open PR for this branch."
[ "$state" = "OPEN" ] || stop "PR #$pr isn't open."
if [ "$draft" = "true" ]; then
  say "PR #$pr is a draft. It's reviewed; it merges once it's marked ready (gh pr ready)."
  exit 0
fi

# 2. The review must cover the PR's head commit, and that commit must be pushed.
[ "$(git rev-parse HEAD)" = "$head_sha" ] \
  || stop "The local branch (\`$(git rev-parse --short HEAD)\`) doesn't match the PR head (\`${head_sha:0:7}\`). Push or pull, then run the review again."
marker="$("$here/pr-review-hook.sh" --marker)" \
  || stop "No review is recorded for \`${head_sha:0:7}\`. Run /simplify and /code-review, then \`pr-review-hook.sh --done\`."
# --marker also accepts review-fix commits made after --done; for merging, the
# recorded result must be for exactly the head commit.
[ "$(head -n1 "$marker")" = "$head_sha" ] \
  || stop "The recorded review is for an earlier commit than \`${head_sha:0:7}\`. Run the review again, then \`pr-review-hook.sh --done\`."

# 3. The review must be clean.
unresolved="$(sed -n 's/^unresolved=//p' "$marker" | tail -n1)"
[[ $unresolved =~ ^[0-9]+$ ]] || stop "The recorded review has no bug count (\`--done --unresolved <n>\`), so it can't be called clean."
[ "$unresolved" -eq 0 ] || stop "/code-review left $unresolved bug(s) unfixed."

# 4. Owner approval: the session's reasons plus the deterministic check.
git fetch -q origin "$base" || stop "Couldn't fetch \`$base\`."
reasons="$( { sed -n 's/^hold=//p' "$marker"; risk_reasons "origin/$base...$head_sha"; } | sed '/^[[:space:]]*$/d' | sort -u)"
if [ -n "$reasons" ]; then
  bullets="- ${reasons//$'\n'/$'\n'- }"
  owner="$(gh repo view --json owner --jq .owner.login 2>/dev/null)"
  run gh label create "$APPROVAL_LABEL" --color D93F0B --description "Auto-merge held: owner approval needed" --force
  run gh pr edit "$pr" --add-label "$APPROVAL_LABEL"
  run gh pr comment "$pr" --body "$(printf '**Auto-merge held: this needs approval from @%s.**\n\nThe review is clean, but the change falls under a rule that needs the owner to merge it by hand:\n\n%s\n' \
    "${owner:-the repo owner}" "$bullets")"
  say "held for owner approval:"; printf '%s\n' "$bullets"
  exit 0
fi

# 5. Every other check on the head commit must pass. `gh pr checks` covers
# both check runs (gitleaks) and commit statuses (Vercel). An error or an
# empty list counts as "still pending" and is retried until the deadline.
# Checks for a fresh push can take a few seconds to register, so "all done"
# must hold on two polls in a row before merging.
deadline=$(( $(date +%s) + PR_MERGE_TIMEOUT_SECONDS ))
settled=0
while :; do
  checks="$(gh pr checks "$pr" --json name,bucket 2>/dev/null)"
  read -r total pending failed < <(jq -r 'if type == "array" then [length, ([.[] | select(.bucket == "pending")] | length),
    ([.[] | select(.bucket == "fail" or .bucket == "cancel") | .name] | join(",") | if . == "" then "-" else . end)]
    else [0, 0, "-"] end | @tsv' <<<"${checks:-null}")
  [ "$failed" = "-" ] || stop "Checks failed on \`${head_sha:0:7}\`: ${failed//,/, }."
  if [ "$total" -gt 0 ] && [ "$pending" -eq 0 ]; then
    [ "$settled" = 1 ] || [ "$DRY_RUN" = "1" ] && break
    settled=1
  else
    settled=0
  fi
  if [ "$(date +%s)" -ge "$deadline" ]; then
    stop "Checks on \`${head_sha:0:7}\` didn't finish within $((PR_MERGE_TIMEOUT_SECONDS / 60)) minutes ($total check(s), $pending pending)."
  fi
  if [ "$DRY_RUN" = "1" ]; then
    say "[dry-run] checks not finished yet ($pending of $total pending); would keep waiting"
    break
  fi
  say "waiting for checks ($pending of $total pending)…"
  sleep 30
done

# Merge exactly the commit that was reviewed and checked. --match-head-commit
# refuses if the head moved; gh also refuses drafts, closed PRs and conflicts.
# Not --delete-branch: it also switches the local checkout to the base branch,
# which fails in a worktree when the base is checked out elsewhere.
run gh pr merge "$pr" --squash --match-head-commit "$head_sha" \
  || stop "\`gh pr merge\` failed: new commits, no longer ready, or conflicts with \`$base\`?"
run gh api -X DELETE "repos/{owner}/{repo}/git/refs/heads/$(jq -rn --arg b "$branch" '$b|@uri')" >/dev/null \
  || say "merged, but couldn't delete the branch on GitHub."
run gh pr comment "$pr" --body "**Auto-merged** \`${head_sha:0:7}\`: one /simplify + /code-review pass found nothing left to fix, all checks passed, and nothing needed owner approval."
say "merged PR #$pr at ${head_sha:0:7}."

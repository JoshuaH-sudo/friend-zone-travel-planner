#!/usr/bin/env bash
# Auto-merge gate for the claude-pr-review workflow.
# See openspec/changes/add-pr-simplify-review (design 5).
#
# Merges the PR only when:
#   1. /simplify and /code-review both succeeded,
#   2. /code-review left no unresolved findings,
#   3. nothing in the change needs the owner's approval (data-dropping or
#      renaming migrations, irreversible effects, no verified rollback), and
#   4. every other check on the latest commit is green.
# Anything else, including missing or unreadable inputs, means "do not merge".
#
# Env:
#   PR_NUMBER, BASE_REF, HEAD_REF        PR details
#   SIMPLIFY_OUTCOME, REVIEW_OUTCOME     step outcomes (success|failure|...)
#   REVIEW_JSON                          /code-review structured output
#   SELF_CHECK_NAME                      this job's check-run name (ignored)
#   OWNER                                login to @mention when approval is needed
#   CI_DISPATCH_WORKFLOWS                space-separated workflow files to
#                                        re-run on bot commits (default gitleaks.yml)
#   CHECK_TIMEOUT_SECONDS                how long to wait for checks (default 1200)
#   DRY_RUN=1                            print actions instead of doing them
#   GATE_MODE=risk                       only run the deterministic risk check
#                                        on RISK_RANGE (default BASE_REF...HEAD) and print it

set -uo pipefail

APPROVAL_LABEL="needs-owner-approval"
: "${CI_DISPATCH_WORKFLOWS:=gitleaks.yml}"
: "${CHECK_TIMEOUT_SECONDS:=1200}"
: "${DRY_RUN:=0}"

run() {
  if [ "$DRY_RUN" = "1" ]; then echo "[dry-run] $*"; else "$@"; fi
}

comment() {
  run gh pr comment "$PR_NUMBER" --body "$1"
}

# Deterministic risk check on the diff, as a backstop to Claude's judgment.
# Prints one reason per line; empty output means nothing was found.
risk_reasons() {
  local range="$1" diff schema_diff db_diff changed_files
  # Captured first and matched with <<<: piping into `grep -q` under pipefail
  # can SIGPIPE git and turn a match into "no risk".
  # If the diff can't be computed, hold the PR rather than reporting "no risk".
  diff="$(git diff "$range" -- . ':(exclude)openspec/**' ':(exclude)*.md')" \
    || { echo "Couldn't compute the diff to check for risky changes (no verified rollback)."; return; }
  schema_diff="$(git diff "$range" -- 'lib/rxdb-schema.ts' | grep -E '^[-+]' | grep -vE '^(\+\+\+|---) ')"
  db_diff="$(git diff "$range" -- 'lib/rxdb-database.ts' | grep -E '^[-+]' | grep -vE '^(\+\+\+|---) ')"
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
  # SQL or other migration files that drop or rename data.
  if grep -qiE '^\+.*\b(drop[[:space:]]+(table|column|schema|database|index)|rename[[:space:]]+(column|to)|truncate[[:space:]]+table|alter[[:space:]]+table.*[[:space:]]drop)\b' <<<"$diff"; then
    echo "The diff adds SQL that drops, truncates or renames data."
  fi
  if grep -qiE '(^|/)(migrations?|supabase)/' <<<"$changed_files"; then
    echo "The PR adds or changes files in a migrations directory."
  fi
}

if [ "${GATE_MODE:-}" = "risk" ]; then
  risk_reasons "${RISK_RANGE:-${BASE_REF}...HEAD}"
  exit 0
fi

stop() {
  echo "Not merging: $1"
  comment "**Auto-merge skipped.** $1"
  exit 0
}

# 1. Both review passes must have succeeded.
if [ "${SIMPLIFY_OUTCOME:-}" != "success" ] || [ "${REVIEW_OUTCOME:-}" != "success" ]; then
  stop "A review step didn't finish (\`/simplify\`: ${SIMPLIFY_OUTCOME:-unknown}, \`/code-review\`: ${REVIEW_OUTCOME:-unknown}). Merge by hand once you've checked the PR."
fi

# 2. The review must be clean.
if ! printf '%s' "${REVIEW_JSON:-}" | jq -e 'type == "object" and (.unresolved_findings | type == "number" and . >= 0 and . == floor) and (.needs_owner_approval | type == "boolean")' >/dev/null 2>&1; then
  stop "\`/code-review\` didn't return a readable result, so the gate can't tell whether the review is clean."
fi
unresolved="$(printf '%s' "$REVIEW_JSON" | jq -r '.unresolved_findings')"
if [ "$unresolved" -gt 0 ]; then
  stop "\`/code-review\` left $unresolved finding(s) unresolved. See its comment above."
fi

git fetch -q origin "$BASE_REF" "$HEAD_REF" || stop "Couldn't fetch \`$BASE_REF\` and the PR branch."
head_sha="$(gh pr view "$PR_NUMBER" --json headRefOid --jq .headRefOid)"
[ -n "$head_sha" ] || stop "Couldn't read the PR's latest commit from GitHub."
range="origin/${BASE_REF}...${head_sha}"
# The local checkout is what the review passes saw (plus their own pushes). A
# different remote head means someone else pushed during the run: unreviewed.
if [ "$DRY_RUN" != "1" ] && [ "$head_sha" != "$(git rev-parse HEAD)" ]; then
  stop "New commits were pushed to the PR during the review, so they weren't reviewed. Mark the PR ready again or merge by hand."
fi

# 3. Owner approval: Claude's assessment plus the deterministic backstop.
reasons="$(printf '%s' "$REVIEW_JSON" | jq -r 'if .needs_owner_approval then (.approval_reasons // ["(no reason given)"])[] else empty end')"
reasons="$(printf '%s\n%s\n' "$reasons" "$(risk_reasons "$range")" | sed '/^[[:space:]]*$/d' | sort -u)"
if [ -n "$reasons" ]; then
  run gh label create "$APPROVAL_LABEL" --color D93F0B --description "Auto-merge held: owner approval needed" --force
  run gh pr edit "$PR_NUMBER" --add-label "$APPROVAL_LABEL"
  body="$(printf '**Auto-merge held: this needs approval from @%s.**\n\nThe review is clean, but the change falls under a rule that needs the owner to merge it by hand:\n\n%s\n\nRollback: %s\n' \
    "$OWNER" "$(printf '%s\n' "$reasons" | sed 's/^/- /')" \
    "$(printf '%s' "$REVIEW_JSON" | jq -r '.rollback // "not stated"')")"
  comment "$body"
  echo "Held for owner approval."
  exit 0
fi

# 4. CI must be green at the latest commit. Commits pushed by this workflow
# with GITHUB_TOKEN don't trigger other workflows, so re-run CI by dispatch.
if [ "$head_sha" != "${PR_HEAD_SHA_AT_START:-$head_sha}" ]; then
  for wf in $CI_DISPATCH_WORKFLOWS; do
    run gh workflow run "$wf" --ref "$HEAD_REF"
  done
  [ "$DRY_RUN" = "1" ] || sleep 20
fi

repo="${GITHUB_REPOSITORY:-$(gh repo view --json nameWithOwner --jq .nameWithOwner)}"
deadline=$(( $(date +%s) + CHECK_TIMEOUT_SECONDS ))
while :; do
  # A failed API call counts as "still pending" and is retried until the deadline.
  runs="$(gh api --paginate "repos/$repo/commits/$head_sha/check-runs" --jq '.check_runs[]' \
    | jq -s --arg self "${SELF_CHECK_NAME:-}" '[.[] | select(.name != $self)]')" || runs='[]'
  statuses="$(gh api "repos/$repo/commits/$head_sha/status" --jq '.state + " " + (.total_count|tostring)')" || statuses="pending 1"
  total="$(jq 'length' <<<"$runs")"
  pending="$(jq '[.[] | select(.status != "completed")] | length' <<<"$runs")"
  failed="$(jq -r '[.[] | select(.status == "completed" and (.conclusion | IN("success","neutral","skipped") | not)) | .name] | join(", ")' <<<"$runs")"
  status_state="${statuses% *}"; status_count="${statuses#* }"

  if [ -n "$failed" ]; then
    stop "Checks failed on \`${head_sha:0:7}\`: $failed."
  fi
  if [ "$status_count" -gt 0 ] && { [ "$status_state" = "failure" ] || [ "$status_state" = "error" ]; }; then
    stop "A commit status on \`${head_sha:0:7}\` is \`$status_state\`."
  fi
  if [ "$total" -gt 0 ] && [ "$pending" -eq 0 ] && { [ "$status_count" -eq 0 ] || [ "$status_state" = "success" ]; }; then
    break
  fi
  if [ "$(date +%s)" -ge "$deadline" ]; then
    stop "Checks on \`${head_sha:0:7}\` didn't finish within $((CHECK_TIMEOUT_SECONDS / 60)) minutes ($total check run(s), $pending pending, commit status \`$status_state\`)."
  fi
  if [ "$DRY_RUN" = "1" ]; then
    echo "[dry-run] checks not finished yet ($total runs, $pending pending, status $status_state); would keep waiting"
    break
  fi
  sleep 30
done

# Merge exactly the commit that was reviewed and checked.
pr="$(gh pr view "$PR_NUMBER" --json isDraft,state,mergeable,headRefOid)" || stop "Couldn't read the PR from GitHub before merging."
if [ "$(jq -r .headRefOid <<<"$pr")" != "$head_sha" ]; then
  stop "New commits were pushed while the checks ran. Mark the PR ready again or merge by hand."
fi
if [ "$(jq -r .state <<<"$pr")" != "OPEN" ] || [ "$(jq -r .isDraft <<<"$pr")" = "true" ]; then
  stop "The PR is no longer open and ready for review."
fi
if [ "$(jq -r .mergeable <<<"$pr")" = "CONFLICTING" ]; then
  stop "The PR has merge conflicts with \`$BASE_REF\`."
fi

run gh pr merge "$PR_NUMBER" --squash --delete-branch --match-head-commit "$head_sha"
comment "**Auto-merged** \`${head_sha:0:7}\`: the review was clean, all checks passed, and nothing needed owner approval. Rollback: $(printf '%s' "$REVIEW_JSON" | jq -r '.rollback // "revert this merge"')"

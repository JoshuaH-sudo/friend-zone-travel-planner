# Proposal

## Why

The `claude-pr-review` workflow (CRT-17) runs `/simplify` and `/code-review --fix` in CI when a PR is ready, then auto-merges it when it's clean. In practice that's a second, slower loop: each CI run fixes a few more nits, pushes a bot commit, and the gate holds the PR on findings that a fresh session without context raises. On PR #81 it took three runs and still didn't merge.

Most PRs here are opened by a Claude Code session, which has the full context of the change. One `/simplify` and one `/code-review --fix` pass in that session is enough. After that, the PR should merge by itself once its other checks pass, with no further review loop.

## What Changes

- **Remove the CI review**: delete `.github/workflows/claude-pr-review.yml` and `scripts/ci/pr-merge-gate.sh`. The `CLAUDE_CODE_OAUTH_TOKEN` secret is no longer used; the owner can delete it.
- **Claude Code hook** (`PostToolUse` on `Bash`, `scripts/claude/pr-review-hook.sh`):
  - It fires after a session successfully runs `gh pr create` (draft or not) or `gh pr ready`. It ignores everything else, including `gh pr ready --undo`, `--help` and `--dry-run`.
  - It tells Claude, as hook feedback, to:
    - run `/simplify` and then `/code-review medium --fix` on the branch, once;
    - keep only fixes that pass the unit tests (lint is broken on `main`, see design 3);
    - commit as `chore: apply /simplify review` and `fix: apply /code-review findings`, and push;
    - record the result with `pr-review-hook.sh --done`, passing the number of real bugs left unfixed and any owner-approval reasons;
    - run `scripts/claude/pr-merge.sh`, and report.
  - It doesn't review twice. If every commit since the last recorded review is a review-fix commit, it skips the review and only asks for the merge step. That covers `gh pr create --draft` followed later by `gh pr ready`.
  - It can be turned off for a session with `CLAUDE_PR_REVIEW_HOOK=off`.
- **New `scripts/claude/pr-merge.sh`** (the merge rules from the old gate, run locally). It squash-merges the PR only when all of these hold:
  - the PR is open and **not a draft**;
  - a review was recorded for the PR's current head commit, and it left **0 unfixed real bugs**;
  - **no owner-approval rule applies**:
    - migrations that drop or rename data;
    - irreversible effects;
    - no verified rollback.

    The session's own judgment is passed in with `--done`. The same deterministic diff check as the old gate also applies: RxDB schema `version` or `migrationStrategies` changes, SQL `DROP`/`RENAME`/`TRUNCATE`, and files in `migrations/` or `supabase/`. When a rule applies, the script adds the `needs-owner-approval` label, @mentions the owner with the reasons, and doesn't merge.

  - **every other check on the head commit has passed** (gitleaks, Vercel, …). It waits for them, up to 20 minutes.

  It merges with `gh pr merge --squash --delete-branch --match-head-commit <sha>`. In every other case it doesn't merge, and it comments why on the PR. It fails closed.

- **Docs**: README and `AGENTS.md` describe the hook and the local merge instead of the CI workflow. `add-pr-simplify-review` is marked as superseded by this change.

## Capabilities

### New Capabilities

<!-- None. -->

### Modified Capabilities

- `agent-workflow`: Claude Code sessions run one `/simplify` and one `/code-review --fix` pass after opening a PR or marking it ready, then auto-merge it when it's clean and its checks pass.

## Out of scope

- A second, independent review in CI.
- PRs not opened or marked ready by a Claude Code session with this repo's hooks (GitHub web page, Copilot, other tools). Those are merged by hand.
- Changing GitHub settings (auto-merge, branch protection). The script waits for checks itself.
- Fixing the broken `bun run lint`. That is separate work.

## Impact

- Removed: `.github/workflows/claude-pr-review.yml`, `scripts/ci/pr-merge-gate.sh`.
- New: `scripts/claude/pr-review-hook.sh`, `scripts/claude/pr-merge.sh`.
- Changed: `.claude/settings.json`, `README.md`, `AGENTS.md`.
- A session that opens a ready PR, or marks one ready, stays busy until the checks finish and the PR merges, up to about 20 minutes. Drafts are reviewed but not merged until they're marked ready.
- No app code, dependencies or data change.

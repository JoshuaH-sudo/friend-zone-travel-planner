# Proposal

## Why

The `claude-pr-review` workflow (CRT-17) runs `/simplify` and `/code-review --fix` in CI when a PR is ready, and auto-merges it when it's clean. It works, but it fixes things late. Each fix is a separate bot commit, and it comes from a fresh session that knows only the diff.

Most PRs here are opened by a Claude Code session, which has the full context of the change. If that session runs the same two passes before it hands the PR over, issues get fixed earlier and by the session that best understands them. CI then usually has nothing left to change. That means fewer bot commits and a faster path to auto-merge.

## What Changes

- **New Claude Code hook** in `.claude/settings.json`: a `PostToolUse` hook on `Bash` that runs `scripts/claude/pr-review-hook.sh`.
  - It fires after a session successfully runs `gh pr create` (draft or not) or `gh pr ready`. It ignores everything else, including `gh pr ready --undo`.
  - It tells Claude, as hook feedback, to:
    - run `/simplify` and then `/code-review --fix` on the branch against its base;
    - keep only fixes that pass the unit tests (lint is pre-existing broken, see design 3);
    - commit with the same messages the CI workflow uses, push, and briefly report what changed.
  - It doesn't fire twice for the same work. If every commit since the last review is a review-fix commit, it stays quiet. That covers `gh pr create --draft` followed later by `gh pr ready`.
  - It never runs inside GitHub Actions, so it doesn't interfere with the CI workflow.
  - It can be turned off for a session with `CLAUDE_PR_REVIEW_HOOK=off`, like the OpenSpec guard.
- **The CI workflow stays as it is.** It is still the authoritative review and the only thing that merges. It covers PRs the hook can't see, such as PRs opened from the GitHub web page, Copilot, other tools, or a session without this repo's hooks.
- **Docs**: the README "Automatic review and merge" section and `AGENTS.md` mention the local first pass.

## Capabilities

### New Capabilities

<!-- None. -->

### Modified Capabilities

- `agent-workflow`: Claude Code sessions run `/simplify` and `/code-review --fix` themselves after opening a PR or marking it ready.

## Out of scope

- Replacing or changing the CI workflow or the merge gate.
- Merging from the hook. Auto-merge stays in CI.
- Hooks for other agents (Copilot, Cursor, Codex). The CI workflow covers their PRs.
- Fixing the broken `bun run lint`. That is separate work.

## Impact

- New: `scripts/claude/pr-review-hook.sh`.
- Changed: `.claude/settings.json`, `README.md`, `AGENTS.md`.
- A Claude session that opens a PR spends a few more minutes and some extra usage on the two passes before it finishes. No app code, dependencies or data change.

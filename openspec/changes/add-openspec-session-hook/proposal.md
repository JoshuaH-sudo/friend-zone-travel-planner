# Proposal

## Why

Every code change in this repo is meant to start with an OpenSpec proposal that a person reviews before any code is written. Today that rule lives only in people's heads and in chat instructions, so an agent session can open the repo and start editing code straight away. We want the repo itself to enforce it: every Claude Code session should be told the rule when it starts, and should be stopped if it tries to change code before a proposal exists.

## What Changes

- A project **Claude Code settings file**, `.claude/settings.json`, checked into the repo, with two hooks:
  - **SessionStart hook** (runs at the start of every session, including resume and after `/clear` or compaction): runs `scripts/claude/openspec-session-start.sh`, which adds context to the session saying:
    - code changes need an OpenSpec proposal in `openspec/changes/<change-id>/` (proposal, design, tasks, spec deltas) first;
    - the agent must stop after writing the proposal and wait for a person's review before implementing;
    - the list of active (not archived) changes, so the agent can pick up an approved one instead of starting a duplicate.
  - **PreToolUse guard** on `Edit`, `Write`, `MultiEdit` and `NotebookEdit`: runs `scripts/claude/openspec-guard.sh`, which blocks a file change outside `openspec/` when the current branch has not added or changed any proposal under `openspec/changes/` compared with `main`. The block message tells the agent to write the proposal first. Changes inside `openspec/` are always allowed, so the agent can write the proposal itself.
- The guard does not block shell commands (`Bash`), to keep it simple and avoid false positives on read-only commands. The SessionStart context covers that path.

## Capabilities

### New Capabilities

- `agent-workflow`: How agent sessions in this repo are made to start with an OpenSpec proposal.

### Modified Capabilities

<!-- None. -->

## Out of scope

- Checking that a proposal was actually *approved*. The guard only checks that one exists on the branch; approval stays a human review step (the PR or the thread).
- Hooks for other agents or editors (Copilot, Cursor). `.github/instructions` can get a matching note later.
- CI enforcement (for example, failing a PR that has code but no proposal).

## Impact

- New: `.claude/settings.json`, `scripts/claude/openspec-session-start.sh`, `scripts/claude/openspec-guard.sh`.
- No app code, dependencies or data change. The scripts need only `bash` and `git` (`jq` is used when installed, see design 3).

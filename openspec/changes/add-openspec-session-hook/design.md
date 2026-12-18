# Design

## 1. Where the hooks live

Project-level `.claude/settings.json`, committed to the repo, so every session that opens this repo (local Claude Code, the desktop app, and cloud sessions that clone the repo) picks the hooks up with no per-person setup. Commands use `"$CLAUDE_PROJECT_DIR"/scripts/claude/...` so they work from any working directory.

```json
{
  "hooks": {
    "SessionStart": [
      { "hooks": [{ "type": "command", "command": "\"$CLAUDE_PROJECT_DIR\"/scripts/claude/openspec-session-start.sh" }] }
    ],
    "PreToolUse": [
      {
        "matcher": "Edit|Write|MultiEdit|NotebookEdit",
        "hooks": [{ "type": "command", "command": "\"$CLAUDE_PROJECT_DIR\"/scripts/claude/openspec-guard.sh" }]
      }
    ]
  }
}
```

## 2. SessionStart script

Prints plain text to stdout (Claude Code adds SessionStart stdout to the session's context). Content: the rule in three short lines, then `Active changes:` followed by the folder names under `openspec/changes/` except `archive`. Always exits 0, so a broken script never stops a session from starting.

## 3. Guard script

Reads the hook's JSON on stdin and takes `tool_input.file_path` (or `notebook_path`). Uses `jq` if present, else a small `sed` fallback, so it has no hard dependency.

1. If the path is inside `openspec/`, or outside the repo, allow (exit 0).
2. Work out the base: `git merge-base HEAD origin/main` (falls back to `main`, then to allowing if neither exists).
3. If `git diff --name-only <base>` plus untracked files (`git ls-files --others --exclude-standard`) include any path under `openspec/changes/` other than `openspec/changes/archive/`, allow.
4. Otherwise exit 2 with a message on stderr: "No OpenSpec proposal on this branch. Write one under openspec/changes/<change-id>/ and wait for review before changing code." Exit code 2 makes Claude Code block the tool call and show the message to the agent.

Why "changed on this branch" and not "any active change exists": there are always active changes in the repo, so that check would never block anything.

## 4. Escape hatch

For a trivial fix where a person explicitly says to skip the proposal, setting `OPENSPEC_GUARD=off` in the environment makes the guard allow everything. The SessionStart text still applies.

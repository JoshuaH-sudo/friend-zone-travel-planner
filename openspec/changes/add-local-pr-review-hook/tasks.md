# Tasks

Checks: feed the script sample hook inputs and check its output; shellcheck; a real session opens a test draft PR and runs both passes.

## 1. Hook

- [ ] 1.1 Add `scripts/claude/pr-review-hook.sh` (executable) per design 2.
- [ ] 1.2 Add the `PostToolUse` entry to `.claude/settings.json` per design 1.

## 2. Docs

- [ ] 2.1 Update the README and `AGENTS.md` per design 5.

## 3. Verify

- [ ] 3.1 `shellcheck` passes on the script.
- [ ] 3.2 Sample inputs: `gh pr create --draft …` and `gh pr ready` produce the block reason. `gh pr ready --undo`, `gh pr view`, `git push`, and a command that only mentions `gh pr create` inside a quoted body produce nothing.
- [ ] 3.3 Running it a second time with only review-fix commits since the marker produces nothing. A new non-review commit makes it fire again.
- [ ] 3.4 With `CLAUDE_PR_REVIEW_HOOK=off` or `GITHUB_ACTIONS=true`, it produces nothing.
- [ ] 3.5 Live: this change's own PR, opened from a Claude session, triggers the hook. The session runs both passes and reports.

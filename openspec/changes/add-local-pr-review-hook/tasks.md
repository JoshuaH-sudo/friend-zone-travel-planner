# Tasks

Checks: feed the script sample hook inputs and check its output; shellcheck; a real session opens a test draft PR and runs both passes.

## 1. Hook

- [x] 1.1 Add `scripts/claude/pr-review-hook.sh` (executable) per design 2.
- [x] 1.2 Add the `PostToolUse` entry to `.claude/settings.json` per design 1.

## 2. Docs

- [x] 2.1 Update the README and `AGENTS.md` per design 5.

## 3. Verify

- [x] 3.1 `shellcheck` passes on the script.
- [x] 3.2 Sample inputs: `gh pr create --draft …` (with a heredoc body), `gh pr ready`, `cd … && gh pr ready`, `VAR=$(gh pr create)`, env-prefixed calls, and `gh pr ready --undo && … && gh pr ready` produce the instructions (exit 2). `gh pr ready --undo`, `gh pr view`, `git push`, and a command that only mentions `gh pr create` inside a quoted body produce nothing.
- [x] 3.3 Running it a second time with only review-fix commits since the marker produces nothing. A new non-review commit makes it fire again.
- [x] 3.4 With `CLAUDE_PR_REVIEW_HOOK=off` or `GITHUB_ACTIONS=true`, it produces nothing.
- [x] 3.6 `/simplify` pass on this change: fast exit for unrelated Bash calls (~5 ms), one-pipeline matcher, flattened marker check, dropped the second (sed) JSON parser.
- [x] 3.7 `/code-review --fix` pass on this change fixed 5 parsing bugs: an apostrophe inside double quotes, a multi-line quoted string, `<<<` taken as a heredoc, `#` comments with an apostrophe, and using the project directory instead of the command's `cwd`. All 25 sample cases pass.
- [x] 3.8 CI review of PR #81: `/code-review` fixed `gh -R/--repo`, `then`/`do`/`else`/`!`/`{` prefixes and a stray `--undo`; 30 sample cases pass. Its report of the action's config reset held the merge; the workflow prompts now explain the reset (`add-pr-simplify-review` design 1).
- [ ] 3.5 Live: this change's own PR, opened from a Claude session, triggers the hook. The session runs both passes and reports.

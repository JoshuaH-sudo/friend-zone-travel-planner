# Design

## 1. Settings

Add a `PostToolUse` entry to `.claude/settings.json` next to the existing OpenSpec hooks:

```json
"PostToolUse": [
  {
    "matcher": "Bash",
    "hooks": [
      {
        "type": "command",
        "command": "\"$CLAUDE_PROJECT_DIR\"/scripts/claude/pr-review-hook.sh"
      }
    ]
  }
]
```

`PostToolUse` runs only after the tool call succeeds, so a failed `gh pr create` doesn't trigger a review.

## 2. Script

`scripts/claude/pr-review-hook.sh` reads the hook's JSON from stdin:

1. **Off switches**: exit 0 if `CLAUDE_PR_REVIEW_HOOK=off` or `GITHUB_ACTIONS=true`.
2. **Match**: first a builtin-only fast path: exit unless the raw input contains `gh` and `pr`, because the hook runs after every Bash call. Then take `.tool_input.command` with `jq` (macOS ships it in `/usr/bin`; without `jq` the hook does nothing). In one left-to-right pass that tracks quote state across lines, drop heredoc bodies (but not `<<<` here-strings), quoted strings and `#` comments, so a PR body or commit message that mentions `gh pr create` doesn't count. Split the rest on `;`, `&`, `|` and newlines, and check each command on its own: fire on `gh pr create`, or on `gh pr ready` without `--undo`. Leading `(`, `$(`, `VAR=$(` and env assignments are allowed. A call inside a quoted string, such as `url="$(gh pr create)"`, is not detected; agents run `gh` directly.
3. **Already reviewed?** Git runs in the command's working directory (`.cwd` from the hook input, else `CLAUDE_PROJECT_DIR`), so `cd ../other-worktree && gh pr create` checks that worktree's branch. Keep a marker at `<git dir>/claude-pr-review/<branch>` (override the folder with `CLAUDE_PR_REVIEW_STATE_DIR`, used by tests) holding the commit sha that was last sent for review.
   - If the marker exists and every commit in `<marker>..HEAD` has a subject of `chore: apply /simplify review` or `fix: apply /code-review findings`, exit 0. Nothing new needs review.
   - Otherwise write `HEAD` to the marker and go on.
4. **Base branch**: not looked up in the hook. `gh` calls can be slow or time out, and a hook should be instant. The instructions tell Claude to look it up with `gh pr view --json baseRefName`.
5. **Hand back to Claude**: print the instructions to stderr and exit 2. For `PostToolUse`, exit 2 doesn't undo anything; Claude Code shows stderr to Claude as feedback, and Claude keeps working. This needs no `jq`. The instructions say (abridged):

   > A PR was just opened or marked ready. Before you finish, run the review passes the CI workflow runs, so they find nothing left to fix:
   >
   > 1. Use the Skill tool to run `simplify` on the changes vs `origin/<base>`, and apply the fixes.
   > 2. Then use the Skill tool to run `code-review` with args `medium --fix`, on the branch as it is now.
   > 3. After each pass, run `bun run test:unit`, and `bun run lint` if it works on `<base>`. Revert any fix that breaks them.
   > 4. Commit each pass's fixes separately as `chore: apply /simplify review` and `fix: apply /code-review findings`, then `git push`.
   > 5. Tell the user in one or two lines what each pass changed, or that nothing needed changing.
   >    Don't open another PR, and don't mark the PR ready if it's a draft.

   The skills are called through the Skill tool, not as slash commands, for the same reason as in CI (`add-pr-simplify-review` design 1): the session must keep control after the skill finishes.

Always exit 0 on errors (not a git repo, no `jq`) so the hook never breaks a session.

## 3. Lint

`bun run lint` crashes on `main` (eslint 10 vs `eslint-plugin-react`). The instructions only require lint when it works on the base branch, matching the CI prompts.

## 4. Interaction with CI

- The fix commits use the same messages as CI, so a reviewer sees one convention.
- A pushed draft PR gets reviewed locally. When it's marked ready, CI reviews it again in a fresh session and makes the merge decision. Two passes are deliberate: the local one has context, the CI one is independent and can't be skipped.
- The commits are pushed before CI starts only if Claude finishes before the PR is marked ready. If the PR was opened as ready, CI may start in parallel. The CI checkout is then older than the PR head, and the gate's "new commits pushed during the review" check stops the merge and comments. To merge, mark the PR ready again. Agents here open drafts by default, so this should be rare.

## 5. Docs

- README "Automatic review and merge": add one paragraph on the local first pass and `CLAUDE_PR_REVIEW_HOOK=off`.
- `AGENTS.md`: one line saying Claude Code sessions run the two passes after opening a PR, and other agents should do the same if they can.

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
3. **Already reviewed?** The marker is written only by `pr-review-hook.sh --done`, which the instructions tell Claude to run after both passes. If the session is interrupted before then, the next `gh pr create`/`gh pr ready` asks again. Git runs in the command's working directory (`.cwd` from the hook input, else `CLAUDE_PROJECT_DIR`), so `cd ../other-worktree && gh pr create` checks that worktree's branch. Keep a marker at `<git dir>/claude-pr-review/<branch>` (override the folder with `CLAUDE_PR_REVIEW_STATE_DIR`, used by tests) holding the commit sha of the last completed local review.
   - If the marker exists and every commit in `<marker>..HEAD` has a subject of `chore: apply /simplify review` or `fix: apply /code-review findings`, exit 0. Nothing new needs review.
   - Otherwise go on. (The marker isn't written here.)
4. **Base branch**: not looked up in the hook. `gh` calls can be slow or time out, and a hook should be instant. The instructions tell Claude to look it up with `gh pr view --json baseRefName`.
5. **Hand back to Claude**: print the instructions to stderr and exit 2. For `PostToolUse`, exit 2 doesn't undo anything; Claude Code shows stderr to Claude as feedback, and Claude keeps working. This needs no `jq`. The instructions say (abridged):

   > A PR was just opened or marked ready. Before you finish, run the review passes the CI workflow runs, so they find nothing left to fix:
   >
   > 1. Use the Skill tool to run `simplify` on the changes vs `origin/<base>`, and apply the fixes.
   > 2. Then use the Skill tool to run `code-review` with args `medium --fix`, on the branch as it is now.
   > 3. After each pass, run `bun run test:unit`, and `bun run lint` if it works on `<base>`. Revert any fix that breaks them.
   > 4. Commit each pass's fixes separately as `chore: apply /simplify review` and `fix: apply /code-review findings`, then `git push`.
   > 5. Run `scripts/claude/pr-review-hook.sh --done`, so the hook knows this commit was reviewed.
   > 6. Tell the user in one or two lines what each pass changed, or that nothing needed changing.
   >    Don't open another PR, and don't mark the PR ready if it's a draft.

   The skills are called through the Skill tool, not as slash commands, for the same reason as in CI (`add-pr-simplify-review` design 1): the session must keep control after the skill finishes.

Always exit 0 on errors (not a git repo, no `jq`) so the hook never breaks a session.

## 3. Lint

`bun run lint` crashes on `main` (eslint 10 vs `eslint-plugin-react`). The instructions only require lint when it works on the base branch, matching the CI prompts.

## 4. Recording the review

`pr-review-hook.sh --done [--unresolved <n>] [--hold "<reason>"]...` writes the marker for the current branch:

```
<head sha>
unresolved=<n>
hold=<reason>        (one line per --hold)
```

- `--unresolved` is the number of real bugs (severity important) `/code-review` found and didn't fix, or whose fix was reverted. Nits and pre-existing issues don't count. If it's missing, the review counts as not clean.
- `--hold` is one sentence per owner-approval rule the session thinks applies, naming the file.
- The marker is the only record of the review. The "already reviewed?" check (design 2) reads its first line.

When the hook fires and the review is already recorded (design 2, step 3), it prints a short instruction instead: the branch was already reviewed, so just run `scripts/claude/pr-merge.sh`.

## 5. Merge script

`scripts/claude/pr-merge.sh` runs in the repo, on the PR's branch. It needs `gh`, `jq` and `git`. Every "stop" prints the reason and comments it on the PR, then exits 0.

1. **PR state**: `gh pr view --json number,isDraft,state,headRefOid,baseRefName,mergeable`. Stop if there's no PR or it isn't open. If it's a draft, stop without a comment: "Reviewed; it merges once marked ready."
2. **Review recorded**: the marker's sha must equal the PR's `headRefOid` exactly, unlike the hook's "already reviewed?" check, which also accepts later review-fix commits. That way commits made after `--done` can't merge with an old result. Otherwise stop: a commit wasn't reviewed, or wasn't pushed.
3. **Review clean**: `unresolved=0`. Otherwise stop.
4. **Owner approval**: collect the marker's `hold=` lines plus the deterministic risk reasons for `git diff origin/<base>...<head>` (moved here unchanged from the old `pr-merge-gate.sh`). If there are any, add the `needs-owner-approval` label, comment @mentioning the repo owner with the reasons, and stop.
5. **Checks**: poll `gh pr checks <pr> --json name,bucket` every 30 s. That one call covers check runs (gitleaks) and commit statuses (Vercel). It needs at least one check, none `pending`, and none `fail` or `cancel` (`skipping` is fine), on two polls in a row, because checks for a fresh push take a few seconds to register. An error or an empty list counts as still pending. Stop on any failure, or after 20 minutes (`PR_MERGE_TIMEOUT_SECONDS`).
6. **Merge**: `gh pr merge --squash --match-head-commit <sha>`. `--match-head-commit` refuses if the head moved, and `gh` also refuses drafts, closed PRs and conflicts, so there's no separate re-check. On failure, stop. Then delete the branch with `gh api -X DELETE repos/{owner}/{repo}/git/refs/heads/<branch>` and comment. (Not `--delete-branch`: it also switches the local checkout to the base branch, which fails in a worktree when the base is checked out elsewhere.)

`DRY_RUN=1` prints the label, comment and merge commands instead of running them. `pr-merge.sh --risk <a>..<b>` prints only the deterministic risk reasons for a range.

The session runs `pr-merge.sh` in the background (Bash `run_in_background`), because a foreground command times out long before 20 minutes. Script paths in the hook's instructions use `$(git rev-parse --show-toplevel)`, because the Bash tool doesn't set `$CLAUDE_PROJECT_DIR`.

## 6. Removing the CI review

- Delete `.github/workflows/claude-pr-review.yml` and `scripts/ci/pr-merge-gate.sh`. Its risk check and check-polling move to `pr-merge.sh`.
- Fix commits use the same messages as before.
- PRs opened another way get no automatic review or merge.

## 7. Docs

- README: replace "Automatic review and merge" with a section on the hook, `--done`, `pr-merge.sh`, the owner-approval rules, and `CLAUDE_PR_REVIEW_HOOK=off`.
- `AGENTS.md`: after opening a PR or marking it ready, run the two passes once, record the result with `--done`, and run `pr-merge.sh`. Other agents should do the same if they can.
- `add-pr-simplify-review/proposal.md`: a note at the top saying the CI workflow and merge gate were removed by this change.

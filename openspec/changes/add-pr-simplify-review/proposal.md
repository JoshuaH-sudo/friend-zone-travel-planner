# Proposal

> **Superseded** by `add-local-pr-review-hook`. The CI workflow (`claude-pr-review.yml`) and its merge gate were removed. The review now runs once in the Claude Code session that opens the PR, and that session merges it.

## Why

Pull requests here are often written by agents. They tend to add new helpers, components or logic when the repo already has something that does the job. Reviewers then have to find the duplication by hand. CRT-17 asks for two things:

1. When a PR is opened, or moves from draft to ready for review, run Claude Code's `/simplify` skill on it and push its fixes to the PR.
2. Add a rule to the agents file: reuse existing code before adding new code.
3. (Added in review) After `/simplify`, run `/code-review` in the same hook and fix the bugs it finds.
4. (Added in review) When the review is clean and CI is green on the latest commit, merge the PR automatically. The owner must approve only three exceptions: migrations that drop or rename data, irreversible effects, and changes with no verified rollback.

## What Changes

- **New GitHub Actions workflow** `.github/workflows/claude-pr-review.yml`. A GitHub event (PR opened or ready for review) can't trigger a local Claude Code hook, so this "hook" runs in CI.
  - It runs on `pull_request` `opened` and `ready_for_review`. It runs only when the PR is **not a draft**. A draft that is opened is skipped and handled when it's marked ready. That way it runs once, on code that is ready to review.
  - It runs only for branches in this repo, not forks. Forks can't read repo secrets.
  - It uses `anthropics/claude-code-action@v1` with the prompt `/simplify`, pointed at the PR's diff against its base branch.
  - If `/simplify` changes anything, the workflow commits the changes with the message `chore: apply /simplify review` and pushes them to the PR branch. Then it posts a short PR comment listing what changed. If nothing changes, it only posts the comment.
  - **After `/simplify`**, a second step runs `/code-review medium --fix` on the PR as it is now, including the `/simplify` commit. It fixes the findings it is confident are real bugs, and keeps a fix only if lint and unit tests still pass. Then it commits `fix: apply /code-review findings`, pushes, and posts a comment listing each finding and whether it was fixed. It runs even if `/simplify` failed.
  - **Merge gate** (`scripts/ci/pr-merge-gate.sh`): after both passes, the PR is squash-merged automatically when all of these hold:
    - both passes succeeded and `/code-review` left no unresolved findings;
    - neither Claude's assessment nor a deterministic diff check finds a reason to need the owner's approval;
    - every check on the latest commit is green.
      If an approval rule applies, the PR gets a `needs-owner-approval` label and a comment @mentioning the owner, and isn't merged. In every other case the gate doesn't merge and comments why. Bot commits don't trigger CI, so the gate re-runs gitleaks on them by dispatch, and it only merges the exact commit it checked.
  - It doesn't run again on later pushes (`synchronize`), so its own commit can't start a loop. Pushes made with `GITHUB_TOKEN` don't trigger workflows anyway.
- **New `AGENTS.md`** at the repo root with an "Reuse before you add" rule. It also points to the existing OpenSpec workflow. A new `CLAUDE.md` contains only `@AGENTS.md`, so Claude Code loads the same file. (Claude Code reads `CLAUDE.md`, not `AGENTS.md`. Codex, Copilot and Cursor read `AGENTS.md`.)
- **Secret**: the repo owner adds `CLAUDE_CODE_OAUTH_TOKEN` (from `claude setup-token`) as a repository secret. If the secret is missing, the job is skipped with a notice and doesn't fail.

## Capabilities

### New Capabilities

- `pr-simplify-review`: an automatic `/simplify` pass, then a `/code-review --fix` pass, then auto-merge when it's safe, on pull requests.

### Modified Capabilities

- `agent-workflow`: adds the reuse-first rule for agents.

## Out of scope

- Running `/simplify` on every push to a PR. It costs more and its own commits would add noise to the PR.
- Claude Approvals, and `/code-review` at `max` or `ultra` level (costlier multi-agent reviews).
- Changing GitHub settings (auto-merge, branch protection, rulesets). The gate waits for checks itself.
- Auto-merging PRs from forks or drafts.
- Fork PRs.

## Impact

- New: `.github/workflows/claude-pr-review.yml`, `scripts/ci/pr-merge-gate.sh`, `AGENTS.md`, `CLAUDE.md`.
- Changed: `README.md` (short "Automatic review and merge" section).
- Each non-draft PR uses Claude usage on the owner's account for two runs. The PR gets up to two extra commits: one from `/simplify` and one from `/code-review`.
- PRs that pass the gate land on `main` (and deploy) without a person merging them. Every other PR is unchanged.
- No app code, dependencies or data change.

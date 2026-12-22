# Design

## 1. Workflow

`.github/workflows/claude-pr-review.yml` (the file is the source of truth; this section explains it). One job, `claude-pr-review`, with these steps:

1. **Check for Claude token**: skip the rest with a notice if `CLAUDE_CODE_OAUTH_TOKEN` is missing.
2. **Checkout** the PR branch with full history, set up Bun, and run `bun install --frozen-lockfile`.
3. **`/simplify`** (`anthropics/claude-code-action@v1`): review the branch against `origin/<base>`, apply fixes, run lint and unit tests, commit `chore: apply /simplify review`, push, and comment.
4. **`/code-review --fix`**: run `/code-review medium --fix <PR>` on the branch as it is now, keep only fixes that pass lint and unit tests, commit `fix: apply /code-review findings`, push, and comment. Its final answer is JSON (`--json-schema`) for the merge gate: `unresolved_findings`, `needs_owner_approval`, `approval_reasons`, `rollback`.
5. **Merge gate**: `scripts/ci/pr-merge-gate.sh` (design 5).

It triggers on `pull_request` `opened` and `ready_for_review`, skipping drafts and forks. A concurrency group per PR cancels an older run.

Notes:

- `!draft` + `opened` covers "PR created as ready". `ready_for_review` covers "draft → ready". A PR opened as a draft gets no run until it's marked ready.
- The same-repo check skips forks. They have no access to secrets, and the token can't push to them.
- Commits pushed with `GITHUB_TOKEN` don't start new workflow runs. The workflow also ignores `synchronize`, so there's no loop. The downside is that CI doesn't re-run on the bot commits by itself. The merge gate handles that with `workflow_dispatch` (design 5).
- The action gets the built-in `GITHUB_TOKEN` (`github_token`), so it doesn't need the Claude GitHub App or `id-token: write`. `GH_TOKEN` lets the model post its comment with `gh pr comment`.
- `OPENSPEC_GUARD=off`: the repo's `.claude/settings.json` hooks load in CI too. Without this, the guard would block `/simplify`'s edits on any PR that doesn't touch `openspec/changes/`, and the SessionStart note would tell the model to stop for review. The prompt also says the proposal is already approved.
- **Order**: `/simplify` runs first, then `/code-review --fix`. That way the bug review checks the final code, including anything `/simplify` changed. The second step uses `!cancelled()`, so it still runs if `/simplify` fails.
- `/code-review medium --fix <PR number>`: medium level gives a few high-confidence findings at moderate cost. Higher levels can be set later. `--fix` applies the findings to the working tree, and the prompt then commits and pushes them. The skill reads the PR through `gh pr view`/`gh pr diff`, and it may start subagents, so `Agent` and those `gh` commands are allowed.
- **`/code-review` is called through the Skill tool, not as a leading slash command.** In the first live run (PR #80), a prompt that began with `/code-review …` handed the whole session to the skill. The skill reviewed, fixed and commented, but the main session ran 0 turns, so it never returned the `--json-schema` answer. The action then failed the step, and the gate (correctly) didn't merge. When the session calls the skill as a tool, control comes back to it and it can answer in JSON. `Skill` is in the allowed tools for this reason.
- `bun run lint` currently crashes on `main` (eslint 10 vs `eslint-plugin-react`). The prompts treat a lint failure that also happens without the fixes as pre-existing, and rely on unit tests.
- **Config reset**: when a PR changes `.claude/`, `AGENTS.md`, `CLAUDE.md` or `.husky`, `claude-code-action` puts the base-branch versions of those files back in the working tree before each pass ("PR head is untrusted"), so the PR can't change the reviewer's own settings. On PR #81 the review saw this as uncommitted edits that would remove the hook, and reported it as unresolved, so the gate held the PR. Both prompts now say the reset is expected, must never be committed, and isn't a finding.
- Both Claude steps share one `ALLOWED_TOOLS` env value, so the permission list is defined once.
- `--allowedTools` limits shell access to git, lint, unit tests and PR read/comment. The model can't run arbitrary commands with the write token.
- `/simplify` and `/code-review` are skills that ship with Claude Code. The action runs the Claude Code CLI, so both skills are available there. Step 3.2 confirms this on the PR.

## 2. Auth

The workflow uses `CLAUDE_CODE_OAUTH_TOKEN` (Claude subscription, created with `claude setup-token`). If you prefer API billing, swap it for `anthropic_api_key: ${{ secrets.ANTHROPIC_API_KEY }}`. Only one of the two is needed. If the secret is missing, the job is skipped with a notice and doesn't fail. That way the workflow can merge before the secret exists.

## 3. AGENTS.md

```md
# Agent instructions

## Reuse before you add

Before writing a new function, component, hook, type or util:

1. Search the repo (`lib/`, `components/`, `app/`, `i18n/`) for something that already does the job or nearly does.
2. If it exists, use it. If it nearly fits, extend it in place rather than copying it.
3. Only add new code when nothing suitable exists. Say in the PR description what you looked for.

Duplicate helpers, components or constants will be flagged by the automatic `/simplify` review on the PR.

## OpenSpec first

Code changes start with an OpenSpec proposal in `openspec/changes/<change-id>/`, reviewed by a person before implementation. See `.claude/settings.json` hooks.
```

`CLAUDE.md`:

```md
@AGENTS.md
```

## 4. README

Add a short "Automatic review and merge" section: what each pass does, when the PR is auto-merged, the owner-approval rules, the secret it needs, and how to opt out (keep the PR as a draft and merge it by hand).

## 5. Merge gate

`scripts/ci/pr-merge-gate.sh` runs last (`!cancelled()`), so it runs even if a Claude step failed. It merges only when every condition holds. It **fails closed**: when anything is missing, unreadable or fails, it doesn't merge, and it comments why.

1. **Both passes succeeded**: the `/simplify` and `/code-review` step outcomes are `success`.
2. **Review is clean**: `/code-review`'s JSON parses and `unresolved_findings` is 0. Findings it fixed count as resolved, because their fixes had to pass lint and unit tests.
3. **No owner-approval rule applies.** There are two sources, and either one holds the PR:
   - Claude's assessment (`needs_owner_approval`, with reasons). The prompt spells out the three rules and says "when unsure, true":
     - migrations that drop or rename data,
     - irreversible effects,
     - no verified rollback.
   - A deterministic check on `git diff origin/<base>...<head>` (excluding `openspec/` and Markdown):
     - an RxDB schema `version:` change in `lib/rxdb-schema.ts`;
     - a `migrationStrategies` change in `lib/rxdb-database.ts`;
     - added SQL with `DROP TABLE/COLUMN/…`, `RENAME`, `TRUNCATE` or `ALTER TABLE … DROP`;
     - added or changed files under a `migration(s)/` or `supabase/` directory.

   RxDB migrations run once in each user's browser and can't be undone by reverting the code, so every schema version bump counts as "no verified rollback", even an additive one.

   When a rule applies, the gate creates or applies the `needs-owner-approval` label and posts a comment that @mentions the repo owner with the reasons and the rollback plan. The owner reviews the PR and merges it by hand.

4. **CI green on the latest commit**:
   - If the head commit changed since the event (a bot commit was pushed), the gate dispatches `gitleaks.yml` on the PR branch. Bot pushes don't trigger CI by themselves.
   - It then polls the head commit's check runs, excluding its own `claude-pr-review` check, and its combined commit status (for example Vercel). It needs at least one check run, all completed with `success`, `neutral` or `skipped`, and a commit status of `success` or none.
   - Any failure stops it. After 20 minutes without a result it stops too.
5. **Merge**: it re-reads the PR. If the head moved, the PR isn't open or is a draft, or there are conflicts, it stops. Otherwise it runs `gh pr merge --squash --delete-branch --match-head-commit <sha>`, so only the exact commit that was reviewed and checked is merged. Then it comments the rollback plan.

Notes:

- No repo settings need to change. GitHub's own auto-merge is off and `main` has no active branch protection, so `gh pr merge --auto` wouldn't wait for checks. The gate waits itself.
- A merge made with `GITHUB_TOKEN` doesn't trigger `push` workflows on `main`, so gitleaks doesn't re-scan `main` after an auto-merge. It already passed on the merged commit, and the squash commit has the same tree. Vercel deploys through its GitHub App, not Actions, so it still deploys.
- `DRY_RUN=1` prints the actions instead of running them. `GATE_MODE=risk RISK_RANGE=<a>..<b>` prints only the deterministic risk reasons for a range.

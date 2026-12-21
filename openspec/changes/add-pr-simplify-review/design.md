# Design

## 1. Workflow

`.github/workflows/claude-simplify.yml`:

```yaml
name: claude-simplify

# Runs Claude Code's /simplify on a PR once it is ready for review and pushes
# any fixes to the PR branch. See openspec/changes/add-pr-simplify-review.
on:
  pull_request:
    types: [opened, ready_for_review]

permissions:
  contents: write # push the /simplify commit
  pull-requests: write # post the summary comment

concurrency:
  group: claude-simplify-${{ github.event.pull_request.number }}
  cancel-in-progress: true

jobs:
  simplify:
    # Skip drafts (they run when marked ready) and forks (no secrets, can't push).
    if: >-
      !github.event.pull_request.draft &&
      github.event.pull_request.head.repo.full_name == github.repository
    runs-on: ubuntu-latest
    timeout-minutes: 30
    steps:
      - name: Check for Claude token
        id: token
        env:
          TOKEN: ${{ secrets.CLAUDE_CODE_OAUTH_TOKEN }}
        run: |
          if [ -z "$TOKEN" ]; then
            echo "::notice::CLAUDE_CODE_OAUTH_TOKEN is not set; skipping /simplify."
            echo "present=false" >> "$GITHUB_OUTPUT"
          else
            echo "present=true" >> "$GITHUB_OUTPUT"
          fi

      - uses: actions/checkout@v4
        if: steps.token.outputs.present == 'true'
        with:
          ref: ${{ github.event.pull_request.head.ref }}
          fetch-depth: 0

      - uses: oven-sh/setup-bun@v2
        if: steps.token.outputs.present == 'true'

      - name: Install dependencies
        if: steps.token.outputs.present == 'true'
        run: bun install --frozen-lockfile

      - uses: anthropics/claude-code-action@v1
        if: steps.token.outputs.present == 'true'
        env:
          # The repo's OpenSpec guard is for authoring sessions; this run applies
          # review fixes to a PR whose proposal is already approved.
          OPENSPEC_GUARD: "off"
          GH_TOKEN: ${{ github.token }}
        with:
          claude_code_oauth_token: ${{ secrets.CLAUDE_CODE_OAUTH_TOKEN }}
          github_token: ${{ github.token }}
          prompt: |
            /simplify Review the changes on this branch compared with origin/${{ github.event.pull_request.base.ref }}
            (see `git diff origin/${{ github.event.pull_request.base.ref }}...HEAD`) and apply the fixes.

            - This is an automated review of PR #${{ github.event.pull_request.number }}. Its OpenSpec proposal is
              already approved, so do not write a proposal or stop to ask for review.
            - Follow AGENTS.md. Prefer reusing existing code in the repo over new code.
            - Only change files this PR already touches, unless reusing an existing helper needs an import elsewhere.
            - After applying fixes, run `bun run lint` and `bun run test:unit`. Revert any fix that breaks them.
            - If you changed files, commit them with the message "chore: apply /simplify review" and run `git push`.
            - Finally, run `gh pr comment ${{ github.event.pull_request.number }} --body "..."` once, with a short
              "/simplify review" summary of what you changed and why, or saying nothing needed changing.
          claude_args: >-
            --allowedTools "Read,Glob,Grep,Edit,Write,Bash(git diff:*),Bash(git status:*),Bash(git log:*),Bash(git add:*),Bash(git commit:*),Bash(git push:*),Bash(bun run lint:*),Bash(bun run test:unit:*),Bash(gh pr comment:*)"
```

Notes:

- `!draft` + `opened` covers "PR created as ready". `ready_for_review` covers "draft → ready". A PR opened as a draft gets no run until it's marked ready.
- The same-repo check skips forks. They have no access to secrets, and the token can't push to them.
- Commits pushed with `GITHUB_TOKEN` don't start new workflow runs. The workflow also ignores `synchronize`, so there's no loop. One downside: required checks don't re-run on the bot commit. No checks are required today, so this doesn't matter. If that changes, push with a GitHub App token instead.
- The action gets the built-in `GITHUB_TOKEN` (`github_token`), so it doesn't need the Claude GitHub App or `id-token: write`. `GH_TOKEN` lets the model post its comment with `gh pr comment`.
- `OPENSPEC_GUARD=off`: the repo's `.claude/settings.json` hooks load in CI too. Without this, the guard would block `/simplify`'s edits on any PR that doesn't touch `openspec/changes/`, and the SessionStart note would tell the model to stop for review. The prompt also says the proposal is already approved.
- `--allowedTools` limits shell access to git, lint and unit tests. The model can't run arbitrary commands with the write token.
- `/simplify` is a skill that ships with Claude Code. The action runs the Claude Code CLI, so the skill is available there. Step 3.2 confirms this on the PR.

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

Add a short "Automatic /simplify review" section: when it runs, the secret it needs, how to skip it (open the PR as a draft and push fixes before marking it ready, or delete the bot commit), and that it never blocks merging.

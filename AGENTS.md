# Agent instructions

## Reuse before you add

Before writing a new function, component, hook, type, constant or util:

1. Search the repo (`lib/`, `components/`, `app/`, `i18n/`) for something that already does the job, or nearly does.
2. If it exists, use it. If it nearly fits, extend it in place rather than copying it.
3. Only add new code when nothing suitable exists. Say in the PR description what you looked for.

Duplicate helpers, components or constants get flagged and fixed by the automatic `/simplify` and `/code-review` passes that run when a PR is ready for review (`.github/workflows/claude-pr-review.yml`). If the review is clean and CI is green, that workflow merges the PR automatically. It holds PRs with data-dropping or renaming migrations, irreversible effects, or no verified rollback for the owner. Say in the PR description if your change has any of these.

After you open a PR or mark it ready, run `/simplify` and then `/code-review --fix` on the branch yourself, and push the fixes. Claude Code sessions are reminded to do this by a hook (`scripts/claude/pr-review-hook.sh`). Other agents should do the same if they can.

## OpenSpec first

Code changes start with an OpenSpec proposal in `openspec/changes/<change-id>/`, which a person reviews before implementation. The hooks in `.claude/settings.json` enforce this for Claude Code sessions.

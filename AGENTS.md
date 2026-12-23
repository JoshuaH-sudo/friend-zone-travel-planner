# Agent instructions

## Reuse before you add

Before writing a new function, component, hook, type, constant or util:

1. Search the repo (`lib/`, `components/`, `app/`, `i18n/`) for something that already does the job, or nearly does.
2. If it exists, use it. If it nearly fits, extend it in place rather than copying it.
3. Only add new code when nothing suitable exists. Say in the PR description what you looked for.

Duplicate helpers, components or constants get flagged and fixed by the `/simplify` and `/code-review` passes below.

After you open a PR or mark it ready, run `/simplify` and then `/code-review medium --fix` on the branch yourself, once, and push the fixes. Then record the result with `scripts/claude/pr-review-hook.sh --done --unresolved <n> [--hold "<reason>"]` and run `scripts/claude/pr-merge.sh`. It merges the PR when it's ready, clean and green, and holds it for the owner if it has a data-dropping or renaming migration, irreversible effects, or no verified rollback. Claude Code sessions are told to do all this by a hook (`scripts/claude/pr-review-hook.sh`). Other agents should do the same if they can.

## OpenSpec first

Code changes start with an OpenSpec proposal in `openspec/changes/<change-id>/`, which a person reviews before implementation. The hooks in `.claude/settings.json` enforce this for Claude Code sessions.

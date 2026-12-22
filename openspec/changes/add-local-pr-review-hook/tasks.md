# Tasks

Checks: feed the hook sample inputs; shellcheck; dry-run `pr-merge.sh` against a real PR for each stop reason; a real session opens a PR and it reviews and merges.

## 1. Hook (done)

- [x] 1.1 Add `scripts/claude/pr-review-hook.sh` and the `PostToolUse` entry in `.claude/settings.json`.
- [x] 1.2 Matching: heredocs, quotes, comments, `<<<`, `gh -R`, shell keywords, env/command/exec/time/nohup wrappers, `--undo`/`--help`/`--dry-run`. 36 sample cases pass.
- [x] 1.3 The review is recorded only by `--done`, so an interrupted session gets asked again.

## 2. Remove the CI review

- [x] 2.1 Delete `.github/workflows/claude-pr-review.yml` and `scripts/ci/pr-merge-gate.sh`.
- [x] 2.2 Mark `add-pr-simplify-review` as superseded.

## 3. Local merge (needs approval)

- [x] 3.1 `--done` takes `--unresolved` and `--hold` and writes them to the marker (design 4). The hook's "already reviewed" path asks only for the merge step.
- [x] 3.2 Add `scripts/claude/pr-merge.sh` per design 5, moving the risk check from the old gate.
- [x] 3.3 Update the hook's instructions, README and `AGENTS.md` (design 7).

## 4. Verify

- [x] 4.1 shellcheck on both scripts. Hook sample cases still pass.
- [x] 4.2 `DRY_RUN=1 pr-merge.sh` covers: draft, unreviewed head, unresolved bugs, a hold reason, an RxDB schema bump, failed checks, and the clean path.
- [x] 4.4 `/simplify` pass on PR #88: one `gh pr checks` call per poll instead of two API calls; one `jq` call for PR info and for hook input; tighter fast-path match; `--risk` flag instead of `GATE_MODE`; dropped the redundant pre-merge re-check and a repeated `gh pr view`.
- [x] 4.5 `/code-review --fix` pass on PR #88 fixed 4 bugs: script paths used `$CLAUDE_PROJECT_DIR` (not set in Bash), the 20-minute wait needs a background run, the merge now requires the review for exactly the head commit, and checks must be settled on two polls in a row.
- [ ] 4.3 Live: the next PR opened from a new Claude Code session is reviewed once and merges by itself after its checks pass.

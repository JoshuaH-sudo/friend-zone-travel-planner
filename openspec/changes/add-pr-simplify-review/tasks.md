# Tasks

Checks: `actionlint` on the workflow; with the secret set, open a test PR as ready and confirm a run, a summary comment and (if fixes apply) one bot commit; open a draft, confirm no run, mark it ready, confirm a run; without the secret, confirm the job is skipped with a notice.

## 1. Workflow

- [x] 1.1 Add `.github/workflows/claude-pr-review.yml` per design 1.
- [x] 1.3 Add the `/code-review --fix` step after `/simplify` (design 1).
- [x] 1.4 Add `scripts/ci/pr-merge-gate.sh` and the merge-gate step (design 5).
- [ ] 1.2 Repo owner adds the `CLAUDE_CODE_OAUTH_TOKEN` repository secret (design 2).

## 2. Agent instructions

- [x] 2.1 Add `AGENTS.md` and `CLAUDE.md` per design 3.
- [x] 2.2 Add the README section per design 4.

## 3. Verify

- [x] 3.1 `actionlint .github/workflows/claude-pr-review.yml` passes.
- [ ] 3.2 A non-draft test PR triggers the job, `/simplify` runs, and the PR gets a summary comment.
- [ ] 3.3 A draft PR doesn't trigger the job. Marking it ready does.
- [ ] 3.6 After `/simplify`, `/code-review --fix` runs, applies fixes it is confident in (if any), and posts its own comment.
- [ ] 3.4 The bot commits don't start another `claude-pr-review` run.
- [x] 3.7 `shellcheck` passes on the gate. `GATE_MODE=risk` flags past RxDB schema-bump PRs (#65, #67, FZT-63) and a sample `DROP COLUMN` migration, and doesn't flag recent PRs without migrations.
- [x] 3.8 A dry run against PR #80 covers each path: clean (stops only because the PR is a draft), unresolved findings, owner approval (label and @mention), missing JSON, failed step, a bot commit (dispatches gitleaks), and a failed GitHub API call (fails closed).
- [x] 3.10 First live run on PR #80: `/simplify` found nothing, and `/code-review` fixed two gate bugs (fail-open on a `git diff` error, loose `unresolved_findings` check). The step then failed with no structured output, and the gate held the PR. Fixed by calling the skill through the Skill tool (design 1).
- [ ] 3.9 Live: a clean PR is auto-merged after its checks pass, and a PR with a schema bump is held with the label.
- [ ] 3.5 With no secret, the job ends green with the "skipping" notice.

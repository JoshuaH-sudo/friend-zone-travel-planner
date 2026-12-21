# Tasks

Checks: `actionlint` on the workflow; with the secret set, open a test PR as ready and confirm a run, a summary comment and (if fixes apply) one bot commit; open a draft, confirm no run, mark it ready, confirm a run; without the secret, confirm the job is skipped with a notice.

## 1. Workflow

- [x] 1.1 Add `.github/workflows/claude-simplify.yml` per design 1.
- [x] 1.3 Add the `/code-review --fix` step after `/simplify` (design 1).
- [ ] 1.2 Repo owner adds the `CLAUDE_CODE_OAUTH_TOKEN` repository secret (design 2).

## 2. Agent instructions

- [x] 2.1 Add `AGENTS.md` and `CLAUDE.md` per design 3.
- [x] 2.2 Add the README section per design 4.

## 3. Verify

- [x] 3.1 `actionlint .github/workflows/claude-simplify.yml` passes.
- [ ] 3.2 A non-draft test PR triggers the job, `/simplify` runs, and the PR gets a summary comment.
- [ ] 3.3 A draft PR doesn't trigger the job. Marking it ready does.
- [ ] 3.6 After `/simplify`, `/code-review --fix` runs, applies fixes it is confident in (if any), and posts its own comment.
- [ ] 3.4 The bot commit commits don't start another `claude-simplify` run.
- [ ] 3.5 With no secret, the job ends green with the "skipping" notice.

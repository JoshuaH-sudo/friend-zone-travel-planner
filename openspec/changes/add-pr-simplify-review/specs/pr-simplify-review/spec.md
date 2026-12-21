# Spec Delta

## Purpose

Pull requests get an automatic `/simplify` pass, then a `/code-review --fix` pass. Together they remove duplication, apply reuse and quality fixes, and fix bugs. When the result is clean and safe, the PR is merged automatically.

## ADDED Requirements

### Requirement: Run /simplify when a PR is ready for review

The repo SHALL run Claude Code's `/simplify` skill on a pull request from this repo when it is opened as ready for review or moves from draft to ready for review.

#### Scenario: PR opened as ready

- **WHEN** a non-draft pull request is opened from a branch in this repo
- **THEN** the `claude-pr-review` workflow runs `/simplify` on the PR's diff against its base branch

#### Scenario: Draft marked ready

- **WHEN** a draft pull request is marked ready for review
- **THEN** the `claude-pr-review` workflow runs

#### Scenario: Draft opened

- **WHEN** a pull request is opened as a draft
- **THEN** the workflow does not run `/simplify`

#### Scenario: Fork PR

- **WHEN** a pull request comes from a fork
- **THEN** the workflow does not run `/simplify`

### Requirement: Apply /simplify changes to the PR

The workflow SHALL commit and push any changes `/simplify` makes to the PR branch and post a summary comment on the PR.

#### Scenario: Fixes found

- **WHEN** `/simplify` changes files and lint and unit tests still pass
- **THEN** one commit `chore: apply /simplify review` is pushed to the PR branch and a comment lists the changes

#### Scenario: Nothing to fix

- **WHEN** `/simplify` changes nothing
- **THEN** no commit is pushed and the comment says nothing needed changing

#### Scenario: Bot commit

- **WHEN** the workflow pushes its commit
- **THEN** the `claude-pr-review` workflow does not run again for that push

### Requirement: Run /code-review after /simplify and fix its findings

After the `/simplify` pass, the workflow SHALL run Claude Code's `/code-review` with `--fix` on the PR as it is then, and push the fixes that keep lint and unit tests passing.

#### Scenario: Bugs found

- **WHEN** `/code-review` finds bugs in the PR after `/simplify` has run
- **THEN** the fixes are committed as `fix: apply /code-review findings`, pushed to the PR branch, and a comment lists each finding and whether it was fixed

#### Scenario: Reviews the simplified code

- **WHEN** `/simplify` pushed a commit
- **THEN** `/code-review` reviews the branch including that commit

#### Scenario: No findings

- **WHEN** `/code-review` finds nothing
- **THEN** no commit is pushed and the comment says there were no findings

#### Scenario: /simplify failed

- **WHEN** the `/simplify` step fails
- **THEN** the `/code-review` step still runs

### Requirement: Auto-merge when the review is clean and CI is green

After both passes, the workflow SHALL squash-merge the PR when `/code-review` reports no unresolved findings, no owner-approval rule applies, and every check on the PR's latest commit has passed. In any other case it SHALL NOT merge, and it SHALL comment why.

#### Scenario: Clean and green

- **WHEN** both passes succeed, `/code-review` reports 0 unresolved findings, no approval rule applies, and all checks on the latest commit pass
- **THEN** the PR is squash-merged at exactly that commit, and a comment states the rollback plan

#### Scenario: Unresolved findings

- **WHEN** `/code-review` leaves one or more findings unresolved
- **THEN** the PR is not merged, and a comment says why

#### Scenario: CI fails or doesn't finish

- **WHEN** a check on the latest commit fails, or the checks don't finish within 20 minutes
- **THEN** the PR is not merged, and a comment names the failing checks or the timeout

#### Scenario: Bot commit needs CI

- **WHEN** a review pass pushed a commit
- **THEN** the gate re-runs the CI workflows on that commit and waits for them before merging

#### Scenario: Unreadable review result

- **WHEN** a review step fails, or its result is missing or can't be parsed
- **THEN** the PR is not merged

#### Scenario: New commits during the run

- **WHEN** someone pushes to the PR while the gate is waiting
- **THEN** the PR is not merged

### Requirement: Owner approval for risky changes

The workflow SHALL NOT auto-merge a PR that adds a migration that drops or renames data, has irreversible effects, or has no verified rollback. Instead it SHALL label the PR `needs-owner-approval` and @mention the repo owner with the reasons.

#### Scenario: RxDB schema version bump

- **WHEN** the PR changes a schema `version` in `lib/rxdb-schema.ts` or `migrationStrategies` in `lib/rxdb-database.ts`
- **THEN** the PR is held for owner approval, even if Claude's assessment says it's safe

#### Scenario: SQL that drops or renames data

- **WHEN** the diff adds `DROP`, `RENAME`, `TRUNCATE` or `ALTER TABLE … DROP` SQL, or changes files in a migrations directory
- **THEN** the PR is held for owner approval

#### Scenario: Irreversible effect or no verified rollback

- **WHEN** `/code-review` judges that the PR has an irreversible effect, or that reverting it wouldn't fully restore the previous behaviour and data
- **THEN** the PR is held for owner approval, with Claude's reasons in the comment

### Requirement: Missing credentials do not fail the PR

The workflow SHALL skip with a notice, not fail, when the Claude token secret is not set.

#### Scenario: No secret

- **WHEN** `CLAUDE_CODE_OAUTH_TOKEN` is not set
- **THEN** the job finishes successfully with a notice that the review and auto-merge were skipped

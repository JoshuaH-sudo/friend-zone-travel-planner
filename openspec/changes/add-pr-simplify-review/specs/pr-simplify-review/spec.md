# Spec Delta

## Purpose

Pull requests get an automatic `/simplify` pass, then a `/code-review --fix` pass. Together they remove duplication, apply reuse and quality fixes, and fix bugs before a person reviews the PR.

## ADDED Requirements

### Requirement: Run /simplify when a PR is ready for review

The repo SHALL run Claude Code's `/simplify` skill on a pull request from this repo when it is opened as ready for review or moves from draft to ready for review.

#### Scenario: PR opened as ready

- **WHEN** a non-draft pull request is opened from a branch in this repo
- **THEN** the `claude-simplify` workflow runs `/simplify` on the PR's diff against its base branch

#### Scenario: Draft marked ready

- **WHEN** a draft pull request is marked ready for review
- **THEN** the `claude-simplify` workflow runs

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
- **THEN** the `claude-simplify` workflow does not run again for that push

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

### Requirement: Missing credentials do not fail the PR

The workflow SHALL skip with a notice, not fail, when the Claude token secret is not set.

#### Scenario: No secret

- **WHEN** `CLAUDE_CODE_OAUTH_TOKEN` is not set
- **THEN** the job finishes successfully with a notice that `/simplify` was skipped

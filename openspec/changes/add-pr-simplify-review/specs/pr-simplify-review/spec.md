# Spec Delta

## Purpose

Pull requests get an automatic `/simplify` pass that removes duplication and applies reuse and quality fixes before a person reviews them.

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

### Requirement: Missing credentials do not fail the PR

The workflow SHALL skip with a notice, not fail, when the Claude token secret is not set.

#### Scenario: No secret

- **WHEN** `CLAUDE_CODE_OAUTH_TOKEN` is not set
- **THEN** the job finishes successfully with a notice that `/simplify` was skipped

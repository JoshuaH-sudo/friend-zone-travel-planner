# Spec Delta

## ADDED Requirements

### Requirement: Local review pass after opening a PR

When a Claude Code session in this repo opens a pull request or marks one ready for review, a hook SHALL tell the session to run `/simplify` and then `/code-review --fix` on the branch and push the fixes, before it finishes.

#### Scenario: PR opened from a session

- **WHEN** a Claude Code session successfully runs `gh pr create` (draft or not)
- **THEN** the session is told to run `/simplify` then `/code-review --fix`, keep fixes that pass the unit tests, commit them as `chore: apply /simplify review` and `fix: apply /code-review findings`, push, and report what changed

#### Scenario: PR marked ready from a session

- **WHEN** a session runs `gh pr ready` and there are commits that weren't reviewed yet
- **THEN** the session is told to run both passes

#### Scenario: Nothing new to review

- **WHEN** a session runs `gh pr ready` and every commit since the last local review is a review-fix commit
- **THEN** the hook does nothing

#### Scenario: Other commands

- **WHEN** a session runs any other command, including `gh pr ready --undo` or a command that only mentions `gh pr create` in quoted text
- **THEN** the hook does nothing

#### Scenario: Turned off or in CI

- **WHEN** `CLAUDE_PR_REVIEW_HOOK=off` is set, or the session runs inside GitHub Actions
- **THEN** the hook does nothing

### Requirement: Auto-merge after the local review

After the local review is recorded, the PR SHALL be squash-merged once it is ready for review, the review left no unfixed real bugs, no owner-approval rule applies, and every other check on its head commit has passed. Otherwise it SHALL NOT be merged, and the reason is commented on the PR.

#### Scenario: Clean and green

- **WHEN** a ready PR's head commit has a recorded review with 0 unfixed bugs, no approval rule applies, and all checks pass
- **THEN** it is squash-merged at exactly that commit

#### Scenario: Draft

- **WHEN** the PR is a draft
- **THEN** it is reviewed but not merged, and it merges after `gh pr ready` once its checks pass

#### Scenario: Unreviewed commit

- **WHEN** the PR's head commit has no recorded review
- **THEN** it is not merged

#### Scenario: Owner approval needed

- **WHEN** the session or the deterministic diff check finds a data-dropping or renaming migration, an irreversible effect, or no verified rollback
- **THEN** the PR gets the `needs-owner-approval` label and a comment @mentioning the owner, and is not merged

#### Scenario: Checks fail or time out

- **WHEN** a check fails, or the checks don't finish within 20 minutes
- **THEN** the PR is not merged, and the comment names the failing checks or the timeout

### Requirement: No CI review loop

The repo SHALL NOT run a second Claude review in CI. The local pass is the only automatic review.

#### Scenario: PR marked ready

- **WHEN** a PR is marked ready for review
- **THEN** no GitHub Actions workflow runs `/simplify` or `/code-review` on it

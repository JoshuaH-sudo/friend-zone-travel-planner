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

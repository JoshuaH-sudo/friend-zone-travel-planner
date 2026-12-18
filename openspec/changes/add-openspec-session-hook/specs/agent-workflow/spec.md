# Spec Delta

## Purpose

Agent sessions in this repo start every code change with an OpenSpec proposal that a person reviews first.

## ADDED Requirements

### Requirement: Rule at session start

Every Claude Code session opened in this repo SHALL receive, at start, the rule that code changes need a reviewed OpenSpec proposal first, and the list of active changes.

#### Scenario: New session

- **WHEN** a Claude Code session starts in the repo
- **THEN** its context contains the proposal-first rule and the names of the folders under `openspec/changes/` except `archive`

### Requirement: Code edits blocked without a proposal

A Claude Code file edit outside `openspec/` SHALL be blocked when the current branch has no added or changed proposal under `openspec/changes/` compared with `main`.

#### Scenario: Edit before a proposal

- **WHEN** an agent on a new branch from `main` edits `app/page.tsx`
- **THEN** the edit is blocked with a message to write a proposal under `openspec/changes/` first

#### Scenario: Writing the proposal

- **WHEN** the same agent writes `openspec/changes/my-change/proposal.md`
- **THEN** the edit is allowed

#### Scenario: Edit after a proposal

- **WHEN** the branch has a new or changed proposal under `openspec/changes/` and the agent edits `app/page.tsx`
- **THEN** the edit is allowed

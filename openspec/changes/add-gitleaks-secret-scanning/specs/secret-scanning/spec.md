# Spec Delta

## Purpose

The repo stops secrets such as API keys and tokens from being committed locally or merged through a pull request.

## ADDED Requirements

### Requirement: Shared gitleaks config

The repo SHALL have a `.gitleaks.toml` at its root that extends gitleaks' default rules, used by both the local hook and CI.

#### Scenario: Config is picked up

- **WHEN** `gitleaks git` runs from the repo root
- **THEN** it loads `.gitleaks.toml` and applies the default rules

### Requirement: Pre-commit secret scan

A commit SHALL be blocked when its staged changes contain a secret that gitleaks detects, if gitleaks is installed.

#### Scenario: Secret staged

- **WHEN** a contributor with gitleaks installed stages a file containing an API key or token and runs `git commit`
- **THEN** the commit is blocked and the finding is printed with the secret redacted

#### Scenario: Clean commit

- **WHEN** the staged changes contain no secret
- **THEN** the commit goes through

#### Scenario: gitleaks not installed

- **WHEN** a contributor without gitleaks runs `git commit`
- **THEN** the hook prints how to install gitleaks and the commit goes through

### Requirement: CI secret scan

Every pull request and every push to `main` SHALL run a gitleaks scan that fails when it finds a secret.

#### Scenario: Pull request with a secret

- **WHEN** a pull request adds a commit containing an API key
- **THEN** the `gitleaks` check fails

#### Scenario: Clean pull request

- **WHEN** a pull request contains no secrets
- **THEN** the `gitleaks` check passes

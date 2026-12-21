# Spec Delta

## ADDED Requirements

### Requirement: Reuse existing code before adding new code

The repo SHALL have an `AGENTS.md` at its root, also loaded by Claude Code through `CLAUDE.md`. It tells agents to search for and reuse or extend existing code before adding new functions, components, hooks, types or utils.

#### Scenario: Agent session loads the rule

- **WHEN** a Claude Code, Codex, Copilot or Cursor session starts in the repo
- **THEN** its instructions include the "Reuse before you add" rule

#### Scenario: Something suitable already exists

- **WHEN** an agent needs logic that an existing helper already provides
- **THEN** the agent uses or extends that helper instead of adding a new one

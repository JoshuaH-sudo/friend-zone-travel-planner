# Tasks

Checks: run each script by hand with sample hook JSON, then start a Claude Code session in the repo and confirm the context appears and a code edit is blocked on a branch with no proposal.

## 1. Hooks

- [x] 1.1 Add `scripts/claude/openspec-session-start.sh` (executable) per design 2.
- [x] 1.2 Add `scripts/claude/openspec-guard.sh` (executable) per design 3 and 4.
- [x] 1.3 Add `.claude/settings.json` per design 1.

## 2. Verify

- [x] 2.1 Guard: on a fresh branch from `main`, an edit to `app/page.tsx` is blocked and an edit under `openspec/changes/x/` is allowed; after adding a proposal, the `app/` edit is allowed.
- [ ] 2.2 SessionStart: a new session shows the rule and the active change list. (script output checked by hand; confirm in a real local session)
- [x] 2.3 Mention the hooks in `README.md` under a short "Working with agents" note.

# Proposal

## Why

Nothing stops someone from committing an API key, token or `.env` value to this public repo. The `.gitignore` covers `.env*` and `*.pem`, but a key pasted into source code, a test or a script would still get committed and pushed. CRT-16 asks for [gitleaks](https://github.com/gitleaks/gitleaks) to catch these before they land.

A scan of the current repo (919 commits plus the working tree, gitleaks 8.30.1 default rules) finds **no leaks**, so we can turn scanning on with no baseline and no allowlist.

## What Changes

- **Shared config**: `.gitleaks.toml` at the repo root. It extends gitleaks' default rules (`[extend] useDefault = true`) so local runs and CI use the same rules. Repo-specific rules or allowlists go there later if needed.
- **Pre-commit hook**: `.husky/pre-commit` runs `gitleaks git --pre-commit --staged --redact` on staged changes and blocks the commit if it finds a secret. Husky is already a dependency and `prepare` already sets `core.hooksPath`, but no hook file exists yet, so this is the first one.
  - If `gitleaks` is not installed, the hook prints how to install it (`brew install gitleaks`) and lets the commit through. CI is the backstop.
  - `git commit --no-verify` still skips the hook, as with any git hook.
- **CI**: `.github/workflows/gitleaks.yml` runs on pushes to `main` and on every pull request. It uses `gitleaks/gitleaks-action@v2` with full history (`fetch-depth: 0`) and fails the check when a secret is found. The repo is public and owned by a personal account, so the action needs no `GITLEAKS_LICENSE`.
- **Docs**: a short "Secret scanning" note in `README.md`: what runs where, how to install gitleaks, and what to do on a finding (remove the secret, rotate it; mark a false positive with a `gitleaks:allow` comment or an allowlist entry in `.gitleaks.toml`).

## Capabilities

### New Capabilities

- `secret-scanning`: how the repo stops secrets from being committed or merged.

### Modified Capabilities

<!-- None. -->

## Out of scope

- Running `lint-staged` / Prettier in the new pre-commit hook. It is configured in `package.json` but has never been wired to a hook; turning it on would change everyone's commits and is a separate decision.
- Rewriting git history. The scan found nothing to remove.
- GitHub's own secret scanning and push protection. Those are repo settings, not code; they can be turned on separately and complement gitleaks.
- Installing gitleaks via npm/bun. There is no official npm package; contributors install the binary (Homebrew, release download or Docker).

## Impact

- New: `.gitleaks.toml`, `.husky/pre-commit`, `.github/workflows/gitleaks.yml`.
- Changed: `README.md`.
- No app code, dependencies or data change. Commits get a sub-second extra step when gitleaks is installed.

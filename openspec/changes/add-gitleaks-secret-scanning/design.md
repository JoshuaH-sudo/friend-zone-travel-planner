# Design

## 1. Config

`.gitleaks.toml`:

```toml
title = "friend-zone-travel-planner gitleaks config"

[extend]
useDefault = true
```

gitleaks picks up `.gitleaks.toml` from the scanned repo's root automatically, and the GitHub Action does the same, so local runs and CI share one config with no extra flags.

## 2. Pre-commit hook

`.husky/pre-commit` (husky v9: a plain shell script, no shebang boilerplate needed):

```sh
if command -v gitleaks >/dev/null 2>&1; then
  gitleaks git --pre-commit --staged --redact --no-banner --verbose
else
  echo "gitleaks is not installed, so this commit was not scanned for secrets."
  echo "Install it with: brew install gitleaks (see https://github.com/gitleaks/gitleaks#installing)"
fi
```

- `--staged` scans only what is about to be committed, so it is fast.
- `--redact` keeps the secret itself out of terminal output and logs.
- A non-zero exit from gitleaks blocks the commit (husky passes the exit code through).
- Missing binary → warn and allow. Blocking would lock out anyone who hasn't installed it yet, including agent sessions in fresh environments, and CI catches it anyway.

## 3. CI workflow

`.github/workflows/gitleaks.yml`:

```yaml
name: gitleaks
on:
  push:
    branches: [main]
  pull_request:
  workflow_dispatch:
permissions:
  contents: read
jobs:
  scan:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with:
          fetch-depth: 0
      - uses: gitleaks/gitleaks-action@v2
        env:
          GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}
```

- On `pull_request` the action scans only the PR's commits; on `push` it scans the pushed commits; `workflow_dispatch` lets someone run a scan by hand.
- `permissions: contents: read` is the least the action needs. Leaving out `pull-requests: write` means it won't post PR comments; the failed check and job log (redacted) are enough.
- The action uses the latest gitleaks release, while the hook uses whatever version is installed locally. Both use default rules from `.gitleaks.toml`, so small version differences only add or drop newer rules.

## 4. Handling a finding

Documented in the README:

1. Real secret: remove it from the commit, then **rotate it**. Once it's pushed, treat it as leaked even if the PR is closed.
2. False positive: add `gitleaks:allow` in a comment on that line, or add a path/regex to an `[allowlist]` in `.gitleaks.toml` with a comment saying why.

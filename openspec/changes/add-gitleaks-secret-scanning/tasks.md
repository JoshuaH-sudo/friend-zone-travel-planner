# Tasks

Checks: run gitleaks over history and the working tree with the new config; make a test commit with a fake secret and confirm the hook blocks it, then confirm a clean commit passes; confirm the workflow passes on the PR.

## 1. Scanning

- [x] 1.1 Add `.gitleaks.toml` per design 1.
- [x] 1.2 Add `.husky/pre-commit` (executable) per design 2.
- [x] 1.3 Add `.github/workflows/gitleaks.yml` per design 3.

## 2. Docs

- [x] 2.1 Add a "Secret scanning" section to `README.md` per design 4.

## 3. Verify

- [x] 3.1 `gitleaks git` and `gitleaks dir` with the new config report no leaks.
- [x] 3.2 Staging a file with a fake AWS-style key blocks the commit with a redacted finding; unstaging it lets the commit through.
- [x] 3.3 With `gitleaks` off `PATH`, the hook prints the install hint and the commit goes through.
- [ ] 3.4 The `gitleaks` workflow runs and passes on the PR.

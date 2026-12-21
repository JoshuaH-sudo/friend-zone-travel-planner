This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Tests

```bash
bun run test:unit   # unit tests (bun test), e.g. the airport matcher
bun run cy:run:e2e  # end-to-end tests; needs `bun dev` running
```

## Working with agents

Code changes start with an OpenSpec proposal in `openspec/changes/<change-id>/` that a person reviews before any code is written. `.claude/settings.json` enforces this for Claude Code:

- `scripts/claude/openspec-session-start.sh` runs at the start of every session and adds the rule and the list of active changes to the session.
- `scripts/claude/openspec-guard.sh` blocks file edits outside `openspec/` until the current branch adds or changes a proposal. Set `OPENSPEC_GUARD=off` to turn it off for a session.

## Secret scanning

[gitleaks](https://github.com/gitleaks/gitleaks) stops API keys, tokens and other secrets from being committed. Rules live in `.gitleaks.toml` (gitleaks' defaults).

- **Pre-commit**: `.husky/pre-commit` scans your staged changes and blocks the commit if it finds a secret. Install gitleaks to turn it on: `brew install gitleaks` (or see the [install options](https://github.com/gitleaks/gitleaks#installing)). Without it, the hook prints a reminder and lets the commit through.
- **CI**: the `gitleaks` workflow scans every pull request and push to `main`, and fails the check on a finding.
- **Scan by hand**: `gitleaks git --redact` (history) or `gitleaks dir --redact` (working tree).

If it finds something:

1. **Real secret**: remove it from the commit and **rotate it**. Once it has been pushed, treat it as leaked even if the PR is closed.
2. **False positive**: add a `gitleaks:allow` comment on that line, or add an `[allowlist]` entry to `.gitleaks.toml` with a comment saying why.

## Automatic /simplify and /code-review

When a pull request is opened as ready for review, or a draft is marked ready, the `claude-simplify` workflow runs two Claude Code passes on the PR, one after the other:

1. **`/simplify`** looks for duplicated code, missed reuse of existing helpers and other quality fixes (see the "Reuse before you add" rule in `AGENTS.md`). Its fixes are pushed as a `chore: apply /simplify review` commit.
2. **`/code-review --fix`** then reviews the PR, including the `/simplify` commit, for bugs and fixes the ones it is confident about. Its fixes are pushed as a `fix: apply /code-review findings` commit.

Each pass keeps a fix only if lint and unit tests still pass, and leaves a summary comment on the PR.

- It runs once per PR, not on later pushes. Drafts and fork PRs are skipped.
- It needs the `CLAUDE_CODE_OAUTH_TOKEN` repository secret (create it with `claude setup-token`). Without it, the job is skipped with a notice.
- It is advisory and never blocks merging. If you don't want a pass's changes, revert its commit.

## Data sources

The flight search fills in airport codes, and place fields can suggest cities, from bundled data in `public/data/places/` (see its `NOTICE.md`):

- **Airports** from [OurAirports](https://ourairports.com/data/) (public domain): large and medium airports with an IATA code and scheduled flights.
- **Cities** from [GeoNames](https://www.geonames.org/) (CC BY 4.0): places of 25,000 people or more, with English and German names.

The matcher lives in `lib/places/`. City codes that cover several airports (LON, NYC…) are kept by hand in `lib/places/city-codes.ts`, and names that point at one airport (Wien, Barcelona, Heathrow…) in `lib/places/airport-names.ts`. The design is in `openspec/changes/add-airport-and-destination-autocomplete/`.

To refresh the data, run:

```bash
bun run build:places
```

Downloads are cached in `.cache/places/`. Commit the regenerated files in `public/data/places/`.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

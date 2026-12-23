# GitHub Repo Insights

[![Checks](https://github.com/YangOwen007/github-repo-insights/actions/workflows/ci.yml/badge.svg)](https://github.com/YangOwen007/github-repo-insights/actions/workflows/ci.yml)

Explore the activity, composition, and collaboration behind a public GitHub repository. The report explains what was measured, what is sampled, and what could not be loaded.

![Repository report with commit cadence, language composition, and explicit sample provenance](docs/dashboard.png)

The screenshot shows the **synthetic sample report**, not real repository adoption or activity. The sample runs without GitHub access. A hosted demo has not been configured; run locally using the commands below.

## What you can do

- Analyze `owner/repo` or an HTTPS GitHub repository URL without signing in.
- Explore a 90-day commit window with up to 500 commits, twelve UTC weekly buckets, and explicit completeness information.
- See language byte shares, top contributors, recent issues/PRs, merge times, and public events.
- Keep working when an optional GitHub endpoint fails; unavailable data stays distinct from zero.
- Share a repository URL or export Markdown with source, window, and coverage notes intact.
- Try a clearly labeled sample immediately, with no token or API quota.

This is a repository exploration tool, not a code-quality or security assessment. There is no composite health score.

## Run locally

Use **Node.js 24.18.0 or later within 24.x** and **pnpm 10.34.6**. The lockfile is committed.

```bash
git clone https://github.com/YangOwen007/github-repo-insights.git
cd github-repo-insights
npm install --global pnpm@10.34.6
pnpm install --frozen-lockfile
pnpm dev
```

Open [localhost:3000](http://localhost:3000). The initial sample needs no environment variables or external API access. On Windows, use `pnpm.cmd` if PowerShell blocks the script wrapper.

For live reports, outbound access to GitHub's public API is required. Optionally create `.env.local` using [.env.example](.env.example):

| Variable | Requirement | Purpose |
| --- | --- | --- |
| `GITHUB_TOKEN` | Optional, server-only | Higher public API quota. Use a dedicated fine-grained public-read token. Never prefix with `NEXT_PUBLIC_`. |

There is no database, OAuth callback, or paid API requirement. Unauthenticated GitHub quota is shared by server IP and can exhaust quickly. A token increases quota but does not remove limits.

## How it works

```text
Search / shareable URL
  -> Next.js route: validate input and acquire resource budget
  -> bounded report cache: reuse or coalesce identical requests
  -> GitHub: verify public metadata, then load independent sections
  -> Zod validation + pure UTC metrics + coverage contract
  -> React report / accessible values table / Markdown export
```

The stack is **Next.js 16, React 19, TypeScript, Tailwind CSS 4, Recharts, and Zod**. Unit tests use Node's test runner; production browser tests use Playwright and axe-core. Runtime dependencies remain server/client focused, with no separate backend deployment.

Important decisions:

- **Bounded work:** at most five commit pages and a shared 25-second deadline. Partial results remain useful without unbounded quota consumption.
- **Honest data:** metadata is required, detail sections fail independently, and uncovered weeks are unknown instead of fake inactivity.
- **Small operations footprint:** a 24-entry, 60-second process cache coalesces identical loads. Distributed caching and abuse protection are explicitly outside that guarantee.
- **Reviewable without credentials:** a deterministic synthetic report exercises the same report contract as live data.

Read the [architecture decisions](docs/ARCHITECTURE.md), [measurement methodology](docs/METHODOLOGY.md), and [code walkthrough](docs/WALKTHROUGH.md).

## Verify

```bash
pnpm format:check
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm exec playwright install chromium
pnpm test:e2e
pnpm scan:secrets
pnpm audit:security
```

The browser suite starts its own production server on port 3137 and exercises desktop/mobile layouts, keyboard access, navigation, error recovery, cancellation, clipboard links, downloads, and selected WCAG A/AA rules. It uses API fixtures and needs no GitHub credentials. Automated accessibility checks do not replace manual review.

CI performs a frozen install, formatting, lint, type checking, unit tests, production build, browser tests, secret scans, dependency audit, and startup smoke checks. GitHub Actions are pinned to commit hashes, receive read-only permissions, and do not need a GitHub API token. Dependabot proposes bounded weekly dependency updates.

## Deploy

```bash
pnpm install --frozen-lockfile
pnpm build
pnpm start
```

Use a Node-capable Next.js host; static export cannot serve the live API. [DEPLOYMENT.md](DEPLOYMENT.md) describes Vercel and generic Node hosting, required account setup, post-deploy verification, monitoring, and rollback. `GET /api/health` is liveness only, not proof of GitHub access or available quota.

## Known limits

- Busy repositories can exceed the 500-commit budget. Counts and streaks then become lower bounds; the earliest fetched week may also be partial.
- Issues come from thirty mixed issue/PR records, and PR metrics use thirty recently updated PRs. These are update-biased samples, not complete throughput totals.
- Contributor counts are all-time default-branch contributions for up to five returned accounts. They are not recent activity counts.
- GitHub responses may be cached for fifteen minutes, plus a sixty-second report cache. Assembly time is not the age of every underlying endpoint.
- Resource limits and caches are per process. Multi-instance public hosting needs host-level abuse limits and spend/quota monitoring.
- A hosted preview and license decision remain outstanding. ESLint 9 is deprecated; a major migration should be verified separately. No dependency advisories are suppressed by the audit script.

For details, see [methodology](docs/METHODOLOGY.md) and [security/privacy](SECURITY.md). Comparison, persistent saved searches, GraphQL, and immutable report snapshots are not implemented.

## License

No license has been selected. Public visibility alone is not a license grant.

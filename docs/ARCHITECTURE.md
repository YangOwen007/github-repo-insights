# Architecture and decisions

```text
React report UI
  | submit public owner/repo
  v
GET /api/insights
  | input validation + per-process request budget
  v
Bounded report store (TTL + in-flight coalescing)
  | miss
  v
Public metadata check -> seven independent detail sections
  |                   -> commit pages (maximum five)
  v
Zod validation -> pure metrics -> typed report contract
  |
  v
Charts + accessible tables + coverage notes + Markdown export
```

## Why one application

Next.js route handlers keep the optional GitHub token server-side and the deployment to a single Node application. There is no database requirement. Splitting the backend into another service would add operations work without a current product need.

## Boundaries worth reading

| Module | Responsibility |
| --- | --- |
| `src/lib/github-client.ts` | Strict identifiers, fixed API host, safe redirects, timeouts, sanitized failures |
| `src/lib/github.ts` | Public-only orchestration, bounded pagination, section isolation, report assembly |
| `src/lib/metrics.ts` | Pure date buckets, windows, merge durations, labels, event descriptions |
| `src/lib/report-store.ts` | Bounded TTL cache and in-flight request coalescing |
| `src/lib/schemas.ts` | Runtime upstream validation and the UI/API contract |
| `src/lib/demo.ts` | Deterministic, explicitly synthetic sample; no API access |
| `src/lib/report-export.ts` | Escaped Markdown with provenance and limitations |
| `src/components/repo-insights-dashboard.tsx` | Search, URL navigation, cancellation, and export actions |
| `src/components/report-view.tsx` | Report presentation, section composition, and provenance |
| `src/components/activity-chart.tsx` | Separate chart bundle; tabular values remain available without it |

## Decisions and tradeoffs

**Bounded REST pagination instead of unbounded crawling.** Five pages improve coverage beyond the original 100-record sample while bounding latency and quota. The UI labels lower bounds and unknown weeks instead of overstating completeness. GraphQL would not remove the need for budgets or data interpretation.

**Partial results instead of all-or-nothing fetching.** Metadata is essential; optional sections can fail independently. The contract carries availability so unavailable and empty stay distinct. A section validation failure cannot silently become a measured zero.

**Process cache instead of adding Redis immediately.** A 24-entry, 60-second cache demonstrates reuse and coalescing without imposing a service account. It is not distributed. Hosting request limits or a shared store become necessary if usage grows across instances.

**Synthetic demo instead of a hidden live default.** A new reviewer can exercise the product without a token, quota, or a healthy GitHub connection. Its label is carried into exports. The sample does not fabricate project adoption or pretend to be a real repository.

**Evidence rather than a health score.** Activity, popularity, quality, and security are different concepts. The earlier arbitrary score was removed in favor of transparent metrics and coverage notes.

**Production browser tests rather than build-only confidence.** Playwright covers desktop/mobile navigation, failure recovery, cancellation, exports, and keyboard controls. Axe checks selected WCAG A/AA rules; a passing automated scan is not a complete accessibility audit. Tests use synthetic API responses, not CI secrets or live quota.

## Remaining work

Host-level abuse protection, a hosted smoke test, broader browser coverage, and a license decision remain outside the verified local application. Public deployments should monitor API errors, quota exhaustion, response duration, and hosting spend. See DEPLOYMENT.md and SECURITY.md.

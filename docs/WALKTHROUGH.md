# Understanding and presenting the project

Use this as a reading guide and practice checklist. Only make interview claims you can explain and reproduce.

## A short explanation

"GitHub Repo Insights turns public repository data into an activity and composition report. The server validates GitHub responses, fetches at most 500 commits within a 90-day window, and tells the UI which sections are complete, sampled, or unavailable. The frontend provides charts, accessible tables, shareable URLs, and Markdown exports. A labeled synthetic demo makes the product easy to review without credentials."

## Follow one request

1. Open the application and inspect the synthetic report. No GitHub requests should appear in the browser network panel.
2. Submit a public repository and inspect `/api/insights?repo=...` in the network panel.
3. Read `normalizeRepoInput` in `github-client.ts`. Explain why the host is fixed and why arbitrary URLs are not fetched.
4. Read `getRepoInsights` in `github.ts`. Find the public metadata check, shared deadline, and optional section wrappers.
5. Follow one commit through validation, UTC bucketing in `metrics.ts`, and the chart plus values table.
6. Inspect `sections` and `sampling` in the JSON response. Explain what `null`, zero, and incomplete mean.
7. Request the same repository again. Inspect `X-Report-Cache`; explain cache hits versus coalesced in-flight requests and separate hosting instances.
8. Export the report. Check that source, window, and limitations survive outside the UI.

## Discuss a failure, not just the happy path

Run `pnpm test` and read `tests/reliability.test.mjs`. Trace the later-page failure and optional-endpoint outage cases. Explain why retaining earlier commits is useful, why older buckets become unknown, and why the API still fails when public metadata cannot be verified.

Run `pnpm build` and `pnpm test:e2e`. Open `e2e/report.spec.ts` to see the desktop/mobile journeys. Explain why test fixtures avoid live GitHub quota and which risks still need a hosted smoke test.

## Skills demonstrated by the code

- API integration: validation, sanitized error categories, time budgets, bounded pagination, safe redirects.
- Data transformation: UTC calendar buckets, rolling windows, deduplication, sample interpretation, unknown-value handling.
- Product engineering: useful default experience, URL navigation, cancellation, accessible alternatives, export provenance.
- Reliability: endpoint isolation, bounded caches, request coalescing, regression tests, dependency checks, and CI.
- Technical communication: architecture decisions, measurement definitions, reproducible setup, and deployment/rollback notes.

These are project capabilities, not a claim of employment experience or independent mastery. If you used coding assistance, be prepared to explain how you verified and revised its output.

## Resume wording to adapt after your own walkthrough

- Developed a Next.js/TypeScript repository analytics tool with server-side GitHub REST integration, Zod validation, and bounded 90-day commit analysis.
- Implemented partial-result recovery, a bounded TTL cache with request coalescing, shareable reports, and provenance-aware Markdown export.
- Added unit and production-browser checks for pagination limits, failure recovery, mobile layouts, keyboard access, and accessibility rules in GitHub Actions.

Do not add usage, performance, business-impact, deployment, or coverage numbers unless you have measured and verified them yourself.

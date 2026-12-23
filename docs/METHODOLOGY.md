# What the report measures

The report describes observed public repository data, not code quality, security, project value, or maintainer performance. There is no composite health score.

## Provenance

The landing page displays **synthetic demonstration data**, explicitly labeled in the interface and every export. It makes no GitHub API calls. The example repository, contributors, and metrics are illustrative. Selecting a public repository switches to the GitHub REST API.

Metadata must be available and public before any detail endpoint is requested. Private repositories are rejected even if a configured token could read them. Details have independent availability states. An unavailable section is not rendered as zero or inactivity.

## Commit window and request budget

The server captures one UTC report clock and queries the default branch with a 90-day `since` filter, 100 commits per page. It requests at most five pages (500 commits). All requests share a 25-second report deadline, with a 12-second timeout per request chain. At most three same-origin redirects are followed. A normal report uses eight logical GitHub requests; pagination can raise this to twelve, excluding redirects.

If all pages are fetched, the report labels the requested API window complete. This means complete relative to GitHub's REST response, not independent verification of the underlying Git graph. Concurrent pushes, merges, force-pushes, and GitHub's timestamp filtering can affect pagination. Overlapping commit SHAs are deduplicated.

If the budget is reached or a later page fails, fetched records are retained and the report is incomplete. Commit counts and streaks are observed lower bounds. Earlier calendar weeks outside the fetched coverage are `null` (unknown), not zero. The earliest fetched week can itself be partial. A first-page failure makes the entire commit section unavailable.

## Cadence

The chart contains twelve calendar weeks starting Monday at 00:00 UTC, including the current partial week. It uses commit **committer** dates rather than author dates. Invalid and future dates do not contribute. A commit may therefore appear in a different week than its author date suggests.

The 30/90-day values use rolling windows ending at the captured report clock. Weekly average divides observed commits in the twelve chart buckets by twelve, including inactive/unknown weeks, and is a lower bound for incomplete data. The longest observed streak counts consecutive weeks with fetched commits; it is not a personal GitHub contribution streak. A mature, stable repository can reasonably have little activity.

## Composition and people

Languages are GitHub-reported source bytes, not lines of code, engineering effort, or proficiency. Percentages are rounded to one decimal place and may not sum exactly to 100. Very small languages appear as `<0.1%`. Contributor results contain at most the top five returned by GitHub, with all-time default-branch counts; they do not measure recent contributor activity and may be cached by GitHub.

## Collaboration

The issues endpoint returns the latest thirty updated **mixed issue/PR records**; PRs are filtered out afterward. A separate endpoint returns the latest thirty updated PRs. Thirty-day figures count distinct sampled items updated in the window, not numbers of update events or complete repository throughput. This update-biased sample is especially incomplete for busy repositories.

Mean merge time is created-to-merged duration for sampled PRs merged in the last thirty days, excluding invalid/negative durations. If no such PR is available, merge time is unknown. It must not be used to rank maintainer responsiveness.

Open PR count is derived from the final pagination page using `per_page=1`. Open issues subtract that value from GitHub metadata's combined open issue/PR count. If the open-count endpoint fails, both split counts are unknown. Counts from independently fetched endpoints can briefly disagree during concurrent activity.

Public events are limited to twelve returned records, with eight displayed. GitHub can delay events. This feed is not a complete audit log.

## Caching and sharing

Successful GitHub responses can be cached by Next.js for fifteen minutes. A per-process store holds at most 24 assembled reports for sixty seconds and coalesces identical in-flight loads. Expired entries are replaced and rejected loads are not cached. A partial report can remain cached for sixty seconds. Different hosting instances have independent caches and request guards.

`fetchedAt` records **assembly time**, not the original fetch time of every cached endpoint. Underlying data may be older. Upstream caching plus report caching can extend effective age; do not treat these reports as real-time monitoring.

Shared links contain only the public repository name and fetch current data when opened. They are not immutable snapshots. Markdown downloads include provenance, windows, unavailable sections, and completeness notes. Neither searches nor exports are stored in an application database.

import type { RepoInsightResponse } from "./schemas.ts";

// Keep untrusted GitHub strings from introducing Markdown links or HTML in exported reports.
const text = (value: string) =>
  value.replace(/[\r\n]+/g, " ").replace(/[\\`*_{}\[\]()<>#+.!|]/g, "\\$&");
const count = (value: number | null) =>
  value === null ? "Unavailable" : String(value);

export function reportToMarkdown(report: RepoInsightResponse) {
  const { repo, sampling, collaboration, derived } = report;
  const prefix = sampling.commitsComplete ? "" : "At least ";
  return [
    `# Repository report: ${text(repo.fullName)}`,
    "",
    report.source === "demo"
      ? "**Synthetic demonstration. These are not real GitHub measurements.**"
      : "Source: public GitHub REST API.",
    `Report assembled: ${sampling.fetchedAt}`,
    `Window: ${sampling.windowStart} to ${sampling.windowEnd} (UTC).`,
    "",
    "## Overview",
    `- Stars: ${repo.stars}; forks: ${repo.forks}; watchers: ${repo.watchers}.`,
    `- Open issues: ${count(collaboration.openIssues)}; open PRs: ${count(collaboration.openPullRequests)}.`,
    `- 90-day commits: ${derived.commitsLast90Days === null ? "Unavailable" : prefix + derived.commitsLast90Days}.`,
    `- Commits fetched: ${sampling.commits} across ${sampling.commitPages} page(s); limit ${sampling.commitLimit}.`,
    `- Commit coverage: ${report.sections.commits.available ? (sampling.commitsComplete ? "Complete for the requested API window" : "Incomplete; counts and streaks are lower bounds") : "Unavailable"}.`,
    "",
    "## Languages (bytes)",
    ...(report.languageBreakdown.length
      ? report.languageBreakdown.map(
          (language) =>
            `- ${text(language.name)}: ${language.percent}% (${language.bytes} bytes)`,
        )
      : [
          report.sections.languages.available
            ? "No reported languages."
            : "Languages unavailable.",
        ]),
    "",
    "## Weekly commits",
    "Week starting (UTC) | Commits",
    "--- | ---",
    ...report.commitActivity.map(
      (week) =>
        `${week.weekStart.slice(0, 10)} | ${week.commits ?? "Unknown (outside fetched coverage)"}`,
    ),
    "",
    "## Coverage and limitations",
    `- Collaboration figures use ${sampling.issues} issues from the latest 30 mixed issue/PR records, and ${sampling.pullRequests} PRs. They are samples, not totals.`,
    "- Contributors are the top five returned by GitHub, with all-time default-branch counts.",
    "- The current UTC calendar week is partial. There is no quality or security score.",
    "- Reports can be cached for 60 seconds; upstream responses can be cached for 15 minutes.",
    ...Object.entries(report.sections)
      .filter(([, status]) => status.message)
      .map(([name, status]) => `- ${text(name)}: ${text(status.message!)}`),
    "",
  ].join("\n");
}

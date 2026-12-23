// Pure calculations accept an explicit clock so boundary behavior stays deterministic in tests.
export const DAY = 86400000;
type Commit = { commit: { committer: { date: string } } };

export function withinDays(value: string | null, days: number, now: Date) {
  if (!value) return false;
  const age = now.getTime() - Date.parse(value);
  return Number.isFinite(age) && age >= 0 && age <= days * DAY;
}

export function buildCommitActivity(commits: Commit[], now = new Date()) {
  const monday = new Date(now);
  monday.setUTCDate(now.getUTCDate() - ((now.getUTCDay() + 6) % 7));
  monday.setUTCHours(0, 0, 0, 0);
  const counts = new Map<string, number>();
  for (let offset = 11; offset >= 0; offset--)
    counts.set(new Date(monday.getTime() - offset * 7 * DAY).toISOString(), 0);
  for (const item of commits) {
    const date = new Date(item.commit.committer.date);
    if (!Number.isFinite(date.getTime()) || date > now) continue;
    date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7));
    date.setUTCHours(0, 0, 0, 0);
    const key = date.toISOString();
    if (counts.has(key)) counts.set(key, counts.get(key)! + 1);
  }
  return [...counts].map(([weekStart, commits]) => ({ weekStart, commits }));
}

export function getLongestWeeklyStreak(
  weeks: Array<{ commits: number | null }>,
) {
  let longest = 0;
  let current = 0;
  for (const week of weeks) {
    current = week.commits ? current + 1 : 0;
    longest = Math.max(longest, current);
  }
  return longest;
}

export function buildLanguageBreakdown(map: Record<string, number>) {
  const total = Object.values(map).reduce((sum, value) => sum + value, 0);
  return total
    ? Object.entries(map)
        .map(([name, bytes]) => ({
          name,
          bytes,
          percent: Math.round((bytes / total) * 1000) / 10,
        }))
        .sort((a, b) => b.bytes - a.bytes)
    : [];
}

export function getAverageMergeHours(
  pulls: Array<{ created_at: string; merged_at: string | null }>,
  now: Date,
) {
  const durations = pulls
    .filter((pr) => withinDays(pr.merged_at, 30, now))
    .map(
      (pr) => (Date.parse(pr.merged_at!) - Date.parse(pr.created_at)) / 3600000,
    )
    .filter((hours) => Number.isFinite(hours) && hours >= 0);
  return durations.length
    ? Math.round(
        (durations.reduce((sum, hours) => sum + hours, 0) / durations.length) *
          10,
      ) / 10
    : null;
}

export function buildTopLabels(
  issues: Array<{ labels: Array<{ name: string }> }>,
) {
  const counts = new Map<string, number>();
  for (const issue of issues)
    for (const { name } of issue.labels)
      counts.set(name, (counts.get(name) ?? 0) + 1);
  return [...counts]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
    .slice(0, 5);
}

// This sample ratio can exceed one; zero intake is unknown, never a fabricated percentage.
export function getIssueResolutionRate(
  issues: Array<{ created_at: string; closed_at: string | null }>,
  now = new Date(),
) {
  const opened = issues.filter((issue) =>
    withinDays(issue.created_at, 30, now),
  ).length;
  const closed = issues.filter((issue) =>
    withinDays(issue.closed_at, 30, now),
  ).length;
  return opened ? Math.round((closed / opened) * 100) / 100 : null;
}

export function summarizeEvent(event: {
  type: string;
  payload?: Record<string, unknown>;
}) {
  const descriptions: Record<string, string> = {
    PushEvent: "Pushed commits",
    PullRequestEvent: "Updated a pull request",
    IssuesEvent: "Updated an issue",
    IssueCommentEvent: "Commented on an issue",
    WatchEvent: "Starred the repository",
    ForkEvent: "Forked the repository",
    CreateEvent: "Created a branch or tag",
    DeleteEvent: "Deleted a branch or tag",
    PullRequestReviewEvent: "Reviewed a pull request",
    PullRequestReviewCommentEvent: "Commented on a review",
  };
  return descriptions[event.type] ?? event.type.replace(/Event$/, " activity");
}

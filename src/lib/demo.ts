import { sectionNames, type RepoInsightResponse } from "./schemas.ts";
import { DAY } from "./metrics.ts";

// Deliberately synthetic, fixed data makes the product reviewable without quota or credentials.
// No usernames, adoption counts, or activity here are presented as real GitHub measurements.
export function createDemoReport(): RepoInsightResponse {
  const end = new Date("2026-12-21T16:00:00.000Z");
  const weeklyCounts = [8, 12, 6, 0, 15, 18, 11, 22, 17, 9, 14, 5];
  const weeks = weeklyCounts.map((commits, index) => ({
    weekStart: new Date(Date.UTC(2026, 9, 5) + index * 7 * DAY).toISOString(),
    commits,
  }));
  return {
    source: "demo",
    sections: Object.fromEntries(
      sectionNames.map((name) => [name, { available: true, message: null }]),
    ) as RepoInsightResponse["sections"],
    sampling: {
      commits: 137,
      commitsTruncated: false,
      commitsComplete: true,
      issues: 12,
      pullRequests: 18,
      fetchedAt: end.toISOString(),
      windowStart: new Date(end.getTime() - 90 * DAY).toISOString(),
      windowEnd: end.toISOString(),
      commitPages: 2,
      commitLimit: 500,
    },
    repo: {
      name: "field-notes",
      fullName: "example/field-notes",
      description:
        "An illustrative developer notebook. Explore the report, then analyze a real public repository.",
      url: "https://github.com",
      owner: {
        login: "example",
        avatarUrl: "https://avatars.githubusercontent.com/u/0",
        url: "https://github.com",
      },
      stars: 248,
      forks: 32,
      watchers: 9,
      openIssues: 8,
      primaryLanguage: "TypeScript",
      defaultBranch: "main",
      archived: false,
      visibility: "public",
      sizeKb: 1840,
      createdAt: "2026-05-12T00:00:00.000Z",
      updatedAt: end.toISOString(),
      pushedAt: end.toISOString(),
    },
    languageBreakdown: [
      { name: "TypeScript", bytes: 72000, percent: 72 },
      { name: "CSS", bytes: 18000, percent: 18 },
      { name: "JavaScript", bytes: 10000, percent: 10 },
    ],
    commitActivity: weeks,
    contributors: ["Contributor A", "Contributor B", "Contributor C"].map(
      (login, index) => ({
        login,
        avatarUrl: "https://avatars.githubusercontent.com/u/0",
        profileUrl: "https://github.com",
        contributions: [86, 34, 17][index],
      }),
    ),
    recentActivity: [
      {
        id: "demo-1",
        type: "PullRequestEvent",
        actor: "Contributor A",
        createdAt: end.toISOString(),
        summary: "Merged a pull request",
      },
      {
        id: "demo-2",
        type: "PushEvent",
        actor: "Contributor B",
        createdAt: "2026-12-20T10:00:00.000Z",
        summary: "Pushed documentation updates",
      },
      {
        id: "demo-3",
        type: "IssuesEvent",
        actor: "Contributor C",
        createdAt: "2026-12-19T10:00:00.000Z",
        summary: "Opened an issue",
      },
    ],
    collaboration: {
      openIssues: 8,
      openPullRequests: 3,
      issuesUpdatedLast30Days: 10,
      pullRequestsUpdatedLast30Days: 16,
      mergedPullRequestsLast30Days: 12,
      averagePullRequestMergeHours: 18.4,
      issueResolutionRate: null,
      topLabels: [
        { name: "enhancement", count: 5 },
        { name: "documentation", count: 4 },
        { name: "bug", count: 3 },
      ],
      recentIssues: [
        {
          number: 42,
          title: "Preserve filters when navigating between notebooks",
          url: "https://github.com",
          state: "open",
          updatedAt: end.toISOString(),
          author: "Contributor C",
        },
        {
          number: 39,
          title: "Improve keyboard navigation in the command menu",
          url: "https://github.com",
          state: "closed",
          updatedAt: "2026-12-19T12:00:00.000Z",
          author: "Contributor A",
        },
      ],
      recentPullRequests: [
        {
          number: 45,
          title: "Add search across notebook entries",
          url: "https://github.com",
          state: "closed",
          mergedAt: end.toISOString(),
          updatedAt: end.toISOString(),
          author: "Contributor A",
        },
        {
          number: 44,
          title: "Reduce layout shifts while loading previews",
          url: "https://github.com",
          state: "open",
          mergedAt: null,
          updatedAt: "2026-12-20T12:00:00.000Z",
          author: "Contributor B",
        },
      ],
    },
    derived: {
      commitsLast30Days: 45,
      commitsLast90Days: 137,
      contributorCount: 3,
      averageCommitsPerWeek: 11.4,
      longestWeeklyStreak: 8,
      issuePullRequestVelocity: 26,
    },
    rateLimit: { remaining: null, resetAt: null },
  };
}

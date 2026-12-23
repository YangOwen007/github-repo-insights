import { z } from "zod";
import {
  githubCommitSchema,
  githubContributorSchema,
  githubEventSchema,
  githubIssueSchema,
  githubPullRequestSchema,
  githubRepoSchema,
  type RepoInsightResponse,
} from "./schemas.ts";
import {
  fetchGitHubJson,
  getPaginatedCount,
  InsightsError,
  normalizeRepoInput,
} from "./github-client.ts";
import {
  buildCommitActivity,
  buildLanguageBreakdown,
  buildTopLabels,
  DAY,
  getAverageMergeHours,
  getIssueResolutionRate,
  getLongestWeeklyStreak,
  summarizeEvent,
  withinDays,
} from "./metrics.ts";

export {
  InsightsError,
  normalizeRepoInput,
  getPaginatedCount,
} from "./github-client.ts";
export {
  buildCommitActivity,
  getLongestWeeklyStreak,
  getIssueResolutionRate,
} from "./metrics.ts";
const MAX_COMMIT_PAGES = 5;

// Preserve earlier pages if a later page fails, while explicitly marking the result incomplete.
async function fetchCommits(base: string, since: string, signal: AbortSignal) {
  const commits: z.infer<typeof githubCommitSchema>[] = [];
  let pages = 0;
  for (let page = 1; page <= MAX_COMMIT_PAGES; page++) {
    try {
      const result = await fetchGitHubJson(
        `${base}/commits?per_page=100&since=${encodeURIComponent(since)}&page=${page}`,
        signal,
        409,
      );
      const records = githubCommitSchema.array().parse(result.data);
      commits.push(...records);
      pages++;
      if (!result.headers.link?.includes('rel="next"'))
        return { commits, pages, complete: true, message: null };
    } catch (error) {
      if (!pages) throw error;
      return {
        commits,
        pages,
        complete: false,
        message:
          "A later commit page could not be loaded. Counts are lower bounds.",
      };
    }
  }
  return {
    commits,
    pages,
    complete: false,
    message: "The 500-commit budget was reached. Counts are lower bounds.",
  };
}

// Optional endpoint failures must not erase valid metadata or masquerade as zero activity.
async function section<T>(work: () => Promise<T>, fallback: T) {
  try {
    return {
      data: await work(),
      status: { available: true, message: null as string | null },
    };
  } catch (error) {
    return {
      data: fallback,
      status: {
        available: false,
        message:
          error instanceof InsightsError
            ? error.message
            : "GitHub returned unexpected data for this section.",
      },
    };
  }
}

export async function getRepoInsights(
  rawRepo: string,
): Promise<RepoInsightResponse> {
  const normalized = normalizeRepoInput(rawRepo);
  const signal = AbortSignal.timeout(25000);
  const now = new Date();
  const since = new Date(now.getTime() - 90 * DAY).toISOString();
  const repoResult = await fetchGitHubJson(
    `/repos/${normalized.fullName}`,
    signal,
  );
  const repo = githubRepoSchema.parse(repoResult.data);
  if (repo.private || repo.visibility !== "public")
    throw new InsightsError(
      "Public repository not found. Check the owner and repo name.",
      404,
    );
  const canonical = normalizeRepoInput(repo.full_name);
  const base = `/repos/${canonical.fullName}`;
  const list = async <T>(path: string, schema: z.ZodType<T>) =>
    schema
      .array()
      .parse((await fetchGitHubJson(`${base}${path}`, signal)).data);

  // Metadata is required. All seven independent detail sections degrade separately.
  const [languages, contributors, commits, events, issues, pulls, openPulls] =
    await Promise.all([
      section(
        async () =>
          z
            .record(z.string(), z.number().nonnegative())
            .parse((await fetchGitHubJson(`${base}/languages`, signal)).data),
        {},
      ),
      section(
        () => list("/contributors?per_page=5", githubContributorSchema),
        [],
      ),
      section(() => fetchCommits(base, since, signal), {
        commits: [],
        pages: 0,
        complete: false,
        message: null,
      }),
      section(() => list("/events?per_page=12", githubEventSchema), []),
      section(
        async () =>
          (
            await list(
              "/issues?state=all&sort=updated&direction=desc&per_page=30",
              githubIssueSchema,
            )
          ).filter((issue) => !issue.pull_request),
        [],
      ),
      section(
        () =>
          list(
            "/pulls?state=all&sort=updated&direction=desc&per_page=30",
            githubPullRequestSchema,
          ),
        [],
      ),
      section(
        async () => {
          const result = await fetchGitHubJson(
            `${base}/pulls?state=open&per_page=1`,
            signal,
          );
          return getPaginatedCount(
            result.headers.link,
            z.array(z.unknown()).parse(result.data).length,
          );
        },
        null as number | null,
      ),
    ]);

  const commitData = [
    ...new Map(
      commits.data.commits.map((commit) => [commit.sha, commit]),
    ).values(),
  ];
  const oldest = Math.min(
    ...commitData
      .map((commit) => Date.parse(commit.commit.committer.date))
      .filter(Number.isFinite),
  );
  // Unfetched weeks are unknown, not inactivity. The earliest fetched week can still be partial.
  const weeks = commits.status.available
    ? buildCommitActivity(commitData, now).map((week) => ({
        ...week,
        commits:
          !commits.data.complete &&
          Date.parse(week.weekStart) + 7 * DAY <= oldest
            ? null
            : week.commits,
      }))
    : [];
  const openIssues =
    openPulls.data === null
      ? null
      : Math.max(0, repo.open_issues_count - openPulls.data);
  const updatedIssues = issues.status.available
    ? issues.data.filter((issue) => withinDays(issue.updated_at, 30, now))
        .length
    : null;
  const updatedPulls = pulls.status.available
    ? pulls.data.filter((pr) => withinDays(pr.updated_at, 30, now)).length
    : null;

  return {
    source: "github",
    sections: {
      commits: {
        ...commits.status,
        message: commits.status.message ?? commits.data.message,
      },
      languages: languages.status,
      contributors: contributors.status,
      events: events.status,
      issues: issues.status,
      pullRequests: pulls.status,
      openPullRequests: openPulls.status,
    },
    sampling: {
      commits: commitData.length,
      commitsTruncated: !commits.data.complete,
      issues: issues.data.length,
      pullRequests: pulls.data.length,
      fetchedAt: now.toISOString(),
      windowStart: since,
      windowEnd: now.toISOString(),
      commitPages: commits.data.pages,
      commitLimit: MAX_COMMIT_PAGES * 100,
      commitsComplete: commits.data.complete,
    },
    repo: {
      name: repo.name,
      fullName: repo.full_name,
      description: repo.description,
      url: repo.html_url,
      owner: {
        login: repo.owner.login,
        avatarUrl: repo.owner.avatar_url,
        url: repo.owner.html_url,
      },
      stars: repo.stargazers_count,
      forks: repo.forks_count,
      watchers: repo.subscribers_count ?? repo.watchers_count,
      openIssues,
      primaryLanguage: repo.language,
      defaultBranch: repo.default_branch,
      archived: repo.archived,
      visibility: repo.visibility,
      sizeKb: repo.size,
      createdAt: repo.created_at,
      updatedAt: repo.updated_at,
      pushedAt: repo.pushed_at,
    },
    languageBreakdown: buildLanguageBreakdown(languages.data),
    commitActivity: weeks,
    contributors: contributors.data.map((person) => ({
      login: person.login,
      avatarUrl: person.avatar_url,
      profileUrl: person.html_url,
      contributions: person.contributions,
    })),
    recentActivity: events.data.map((event) => ({
      id: event.id,
      type: event.type,
      actor: event.actor.login,
      createdAt: event.created_at,
      summary: summarizeEvent(event),
    })),
    collaboration: {
      openIssues,
      openPullRequests: openPulls.data,
      issuesUpdatedLast30Days: updatedIssues,
      pullRequestsUpdatedLast30Days: updatedPulls,
      mergedPullRequestsLast30Days: pulls.status.available
        ? pulls.data.filter((pr) => withinDays(pr.merged_at, 30, now)).length
        : null,
      averagePullRequestMergeHours: getAverageMergeHours(pulls.data, now),
      issueResolutionRate: getIssueResolutionRate(issues.data, now),
      topLabels: buildTopLabels(issues.data),
      recentIssues: issues.data.slice(0, 5).map((issue) => ({
        number: issue.number,
        title: issue.title,
        url: issue.html_url,
        state: issue.state,
        updatedAt: issue.updated_at,
        author: issue.user?.login ?? "Deleted account",
      })),
      recentPullRequests: pulls.data.slice(0, 5).map((pr) => ({
        number: pr.number,
        title: pr.title,
        url: pr.html_url,
        state: pr.state,
        updatedAt: pr.updated_at,
        author: pr.user?.login ?? "Deleted account",
        mergedAt: pr.merged_at,
      })),
    },
    derived: {
      commitsLast30Days: commits.status.available
        ? commitData.filter((item) =>
            withinDays(item.commit.committer.date, 30, now),
          ).length
        : null,
      commitsLast90Days: commits.status.available
        ? commitData.filter((item) =>
            withinDays(item.commit.committer.date, 90, now),
          ).length
        : null,
      contributorCount: contributors.data.length,
      averageCommitsPerWeek: weeks.length
        ? Math.round(
            (weeks.reduce((sum, week) => sum + (week.commits ?? 0), 0) /
              weeks.length) *
              10,
          ) / 10
        : null,
      longestWeeklyStreak: weeks.length ? getLongestWeeklyStreak(weeks) : null,
      issuePullRequestVelocity:
        updatedIssues !== null && updatedPulls !== null
          ? updatedIssues + updatedPulls
          : null,
    },
    rateLimit: {
      remaining: repoResult.headers.remaining,
      resetAt: repoResult.headers.resetAt,
    },
  };
}

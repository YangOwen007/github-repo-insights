"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import type { ReactNode } from "react";
import {
  Activity,
  ArrowDownToLine,
  ArrowUpRight,
  Check,
  Copy,
  GitBranch,
  GitCommitHorizontal,
  GitFork,
  GitPullRequest,
  Star,
} from "lucide-react";
import type { RepoInsightResponse } from "@/lib/schemas";
import {
  EmptySection,
  formatDate,
  formatHours,
  formatNumber,
  Panel,
  Stat,
} from "./report-ui";

const ActivityChart = dynamic(() => import("./activity-chart"), {
  ssr: false,
  loading: () => (
    <div className="activity-chart chart-loading">
      Loading chart. Weekly values are available below.
    </div>
  ),
});
const COLORS = [
  "#0f766e",
  "#b66332",
  "#518baa",
  "#868444",
  "#8d567b",
  "#55687f",
];
export const SOURCE = "https://github.com/YangOwen007/github-repo-insights";

// Demo content is never linked as though it came from a real repository.
function RecordLink({
  demo,
  href,
  children,
  className = "",
}: {
  demo: boolean;
  href: string;
  children: ReactNode;
  className?: string;
}) {
  return demo ? (
    <div className={className}>{children}</div>
  ) : (
    <a href={href} target="_blank" rel="noreferrer" className={className}>
      {children}
    </a>
  );
}

// Presentation stays separate from URL navigation and request lifecycle management.
export function ReportView({
  report,
  onCopy,
  onExport,
}: {
  report: RepoInsightResponse;
  onCopy: () => void;
  onExport: () => void;
}) {
  const demo = report.source === "demo";
  const partial = Object.values(report.sections).some(
    (section) => !section.available,
  );
  const bounded =
    !report.sampling.commitsComplete && report.sections.commits.available;
  return (
    <article
      className="report"
      aria-label={`${demo ? "Sample" : "GitHub"} repository report`}
    >
      <div className={`provenance ${demo ? "provenance-demo" : ""}`}>
        <div>
          <span className="status-dot" />
          <strong>
            {demo
              ? "Sample report"
              : partial
                ? "Live source / partial report"
                : "Live GitHub source"}
          </strong>
          <span>
            {demo
              ? "Synthetic data for exploration. Not real GitHub measurements."
              : `Assembled ${formatDate(report.sampling.fetchedAt)}. Upstream data may be cached.`}
          </span>
        </div>
        <span className="provenance-label">
          {demo ? "NO API REQUESTS" : "PUBLIC DATA"}
        </span>
      </div>

      <div className="report-title-row">
        <div>
          <p className="eyebrow">REPOSITORY OVERVIEW</p>
          <h2 className="repo-name">{report.repo.fullName}</h2>
          <p className="repo-description">
            {report.repo.description ?? "No repository description provided."}
          </p>
          <div className="repo-tags">
            <span>
              <GitBranch size={13} aria-hidden="true" />
              {report.repo.defaultBranch}
            </span>
            <span>{report.repo.primaryLanguage ?? "No primary language"}</span>
            <span>{report.repo.archived ? "Archived" : "Not archived"}</span>
            {!demo && (
              <a href={report.repo.url} target="_blank" rel="noreferrer">
                Open on GitHub <ArrowUpRight size={13} aria-hidden="true" />
              </a>
            )}
          </div>
        </div>
        <div className="report-actions">
          <button
            className="button button-secondary button-small"
            type="button"
            onClick={() => void onCopy()}
          >
            <Copy size={15} aria-hidden="true" />
            Copy report link
          </button>
          <button
            className="button button-secondary button-small"
            type="button"
            onClick={onExport}
          >
            <ArrowDownToLine size={15} aria-hidden="true" />
            Export Markdown
          </button>
        </div>
      </div>

      <div className="stats-grid">
        <Stat
          label="Stars"
          value={formatNumber(report.repo.stars)}
          detail="Repository interest"
          icon={Star}
        />
        <Stat
          label="Forks"
          value={formatNumber(report.repo.forks)}
          detail="Repository copies"
          icon={GitFork}
        />
        <Stat
          label="Commits / 90 days"
          value={`${bounded && report.derived.commitsLast90Days !== null ? "At least " : ""}${formatNumber(report.derived.commitsLast90Days)}`}
          detail={
            report.sections.commits.available
              ? report.sampling.commitsComplete
                ? "Complete API window"
                : "Fetch budget reached or interrupted"
              : "Commit endpoint unavailable"
          }
          icon={GitCommitHorizontal}
        />
        <Stat
          label="Open pull requests"
          value={formatNumber(report.collaboration.openPullRequests)}
          detail={`${formatNumber(report.collaboration.openIssues)} open issues`}
          icon={GitPullRequest}
        />
      </div>

      <nav className="report-nav" aria-label="Report sections">
        <a href="#activity">Activity</a>
        <a href="#composition">Composition</a>
        <a href="#collaboration">Collaboration</a>
        <a href="#coverage">Data coverage</a>
      </nav>
      <div className="report-grid">
        <Panel
          id="activity"
          className="activity-panel"
          eyebrow="01 / DEVELOPMENT"
          title="Commit cadence"
          description="Twelve calendar weeks, on the default branch. Current week is partial; all dates are UTC."
        >
          {!report.sections.commits.available ? (
            <EmptySection
              {...report.sections.commits}
              empty="No commits in this window."
            />
          ) : (
            <>
              <div className="inline-metrics">
                <div>
                  <strong>
                    {formatNumber(report.derived.commitsLast30Days)}
                  </strong>
                  <span>observed in 30 days</span>
                </div>
                <div>
                  <strong>
                    {formatNumber(report.derived.averageCommitsPerWeek)}
                  </strong>
                  <span>observed / week</span>
                </div>
                <div>
                  <strong>
                    {formatNumber(report.derived.longestWeeklyStreak)} weeks
                  </strong>
                  <span>longest observed streak</span>
                </div>
              </div>
              {bounded && (
                <p className="section-warning">
                  Incomplete coverage. Counts and streaks are lower bounds. Gaps
                  are unknown, not inactivity.
                </p>
              )}
              <ActivityChart weeks={report.commitActivity} />
              <details className="values-table">
                <summary>View weekly commit values</summary>
                <table>
                  <caption>
                    Observed commits by UTC week
                    {bounded ? " (incomplete coverage)" : ""}
                  </caption>
                  <thead>
                    <tr>
                      <th scope="col">Week starting</th>
                      <th scope="col">Commits</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.commitActivity.map((week) => (
                      <tr key={week.weekStart}>
                        <th scope="row">{formatDate(week.weekStart)}</th>
                        <td>{week.commits ?? "Unknown"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </details>
            </>
          )}
        </Panel>

        <Panel
          id="composition"
          eyebrow="02 / COMPOSITION"
          title="Language mix"
          description="Share of source bytes reported by GitHub, not lines of code."
        >
          {report.languageBreakdown.length ? (
            <>
              <div className="language-bar" aria-hidden="true">
                {report.languageBreakdown.map((language, index) => (
                  <span
                    key={language.name}
                    style={{
                      width: `${language.percent}%`,
                      backgroundColor: COLORS[index % COLORS.length],
                    }}
                  />
                ))}
              </div>
              <ul className="language-list">
                {report.languageBreakdown.map((language, index) => (
                  <li key={language.name}>
                    <span>
                      <i
                        style={{
                          backgroundColor: COLORS[index % COLORS.length],
                        }}
                      />
                      {language.name}
                    </span>
                    <strong>
                      {language.percent < 0.1 ? "<0.1" : language.percent}%
                    </strong>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <EmptySection
              {...report.sections.languages}
              empty="GitHub has not reported any languages."
            />
          )}
        </Panel>

        <Panel
          id="collaboration"
          eyebrow="03 / COLLABORATION"
          title="Issue & pull request flow"
          description={`Recent samples: ${report.sampling.issues} issues from 30 mixed issue/PR records, and ${report.sampling.pullRequests} PRs. These are not totals.`}
        >
          <div className="flow-grid">
            <div>
              <span>Issues updated / 30d</span>
              <strong>
                {formatNumber(report.collaboration.issuesUpdatedLast30Days)}
              </strong>
            </div>
            <div>
              <span>PRs updated / 30d</span>
              <strong>
                {formatNumber(
                  report.collaboration.pullRequestsUpdatedLast30Days,
                )}
              </strong>
            </div>
            <div>
              <span>Sampled merges / 30d</span>
              <strong>
                {formatNumber(
                  report.collaboration.mergedPullRequestsLast30Days,
                )}
              </strong>
            </div>
            <div>
              <span>Mean time to merge</span>
              <strong>
                {formatHours(report.collaboration.averagePullRequestMergeHours)}
              </strong>
            </div>
          </div>
          <p className="footnote">
            Merge time covers only sampled PRs merged in the last 30 days. It is
            not a maintainer performance rating.
          </p>
          <div className="label-list">
            {report.collaboration.topLabels.map((label) => (
              <span key={label.name}>
                {label.name}
                <b>{label.count}</b>
              </span>
            ))}
          </div>
          {(!report.sections.issues.available ||
            !report.sections.pullRequests.available) && (
            <p className="section-warning">
              Some collaboration data is unavailable. See data coverage below.
            </p>
          )}
        </Panel>

        <Panel
          eyebrow="04 / PEOPLE"
          title="Top contributors"
          description="Up to five contributors. Counts are all-time default-branch contributions, not recent activity."
        >
          {report.contributors.length ? (
            <ol className="contributor-list">
              {report.contributors.map((person, index) => (
                <li key={person.login}>
                  <RecordLink
                    demo={!!demo}
                    href={person.profileUrl}
                    className="contributor"
                  >
                    <span className="rank">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    {demo ? (
                      <span className="demo-avatar" aria-hidden="true">
                        {person.login.at(-1)}
                      </span>
                    ) : (
                      <Image
                        src={person.avatarUrl}
                        alt=""
                        width={34}
                        height={34}
                        className="avatar"
                      />
                    )}
                    <span className="contributor-name">{person.login}</span>
                    <strong>{formatNumber(person.contributions)}</strong>
                  </RecordLink>
                </li>
              ))}
            </ol>
          ) : (
            <EmptySection
              {...report.sections.contributors}
              empty="No contributor records available."
            />
          )}
        </Panel>

        <Panel
          eyebrow="05 / WORK IN PROGRESS"
          title="Recent discussions"
          description="Most recently updated work items returned in the sample."
        >
          <h3 className="subheading">Issues</h3>
          <div className="discussion-list">
            {report.collaboration.recentIssues.length ? (
              report.collaboration.recentIssues.map((issue) => (
                <RecordLink
                  key={issue.number}
                  demo={!!demo}
                  href={issue.url}
                  className="discussion"
                >
                  <span
                    className={`work-state ${issue.state === "closed" ? "closed" : ""}`}
                  >
                    {issue.state}
                  </span>
                  <span>
                    <strong>{issue.title}</strong>
                    <small>
                      #{issue.number} / {issue.author}
                    </small>
                  </span>
                </RecordLink>
              ))
            ) : (
              <EmptySection
                {...report.sections.issues}
                empty="No issues returned in the recent sample."
              />
            )}
          </div>
          <h3 className="subheading">Pull requests</h3>
          <div className="discussion-list">
            {report.collaboration.recentPullRequests.length ? (
              report.collaboration.recentPullRequests.map((pr) => (
                <RecordLink
                  key={pr.number}
                  demo={!!demo}
                  href={pr.url}
                  className="discussion"
                >
                  <span
                    className={`work-state ${pr.mergedAt || pr.state === "closed" ? "closed" : ""}`}
                  >
                    {pr.mergedAt ? "merged" : pr.state}
                  </span>
                  <span>
                    <strong>{pr.title}</strong>
                    <small>
                      #{pr.number} / {pr.author}
                    </small>
                  </span>
                </RecordLink>
              ))
            ) : (
              <EmptySection
                {...report.sections.pullRequests}
                empty="No pull requests returned."
              />
            )}
          </div>
        </Panel>

        <Panel
          eyebrow="06 / PUBLIC EVENTS"
          title="Recent activity"
          description="Public events can be delayed by GitHub. This is not a complete audit log."
        >
          {report.recentActivity.length ? (
            <ol className="event-list">
              {report.recentActivity.slice(0, 8).map((event) => (
                <li key={event.id}>
                  <span className="event-marker">
                    <Activity size={14} aria-hidden="true" />
                  </span>
                  <div>
                    <strong>{event.summary}</strong>
                    <p>{event.actor}</p>
                    <time dateTime={event.createdAt}>
                      {formatDate(event.createdAt)}
                    </time>
                  </div>
                </li>
              ))}
            </ol>
          ) : (
            <EmptySection
              {...report.sections.events}
              empty="No recent public events returned."
            />
          )}
        </Panel>
      </div>

      <Panel
        id="coverage"
        className="coverage-panel"
        eyebrow="READ THE NUMBERS RESPONSIBLY"
        title="Data coverage & methodology"
        description="Every report carries its scope. No composite health or quality score."
      >
        <div className="coverage-summary">
          <div>
            <strong>
              {report.sampling.commitsComplete
                ? "Complete commit window"
                : "Incomplete commit window"}
            </strong>
            <p>
              {formatDate(report.sampling.windowStart)} to{" "}
              {formatDate(report.sampling.windowEnd)} / UTC
            </p>
          </div>
          <div>
            <strong>
              {report.sampling.commits} commits / {report.sampling.commitPages}{" "}
              pages
            </strong>
            <p>
              Maximum {report.sampling.commitLimit} commits per report. No
              unbounded crawling.
            </p>
          </div>
        </div>
        <ul className="coverage-list">
          {Object.entries(report.sections).map(([name, section]) => (
            <li key={name}>
              <span
                className={
                  section.available ? "coverage-ok" : "coverage-missing"
                }
              >
                {section.available ? (
                  <Check size={15} aria-hidden="true" />
                ) : (
                  "!"
                )}
              </span>
              <strong>
                {
                  {
                    commits: "Commits",
                    languages: "Languages",
                    contributors: "Contributors",
                    events: "Public events",
                    issues: "Issues",
                    pullRequests: "PR sample",
                    openPullRequests: "Open PR count",
                  }[name]
                }
              </strong>
              <span>
                {section.message ??
                  (section.available ? "Available" : "Unavailable")}
              </span>
            </li>
          ))}
        </ul>
        <p className="footnote">
          {demo
            ? "This entire report is synthetic, including repository counts and people. "
            : "GitHub responses can be cached for 15 minutes; assembled reports for 60 seconds. "}
          Sparse activity does not imply poor quality. Open issue and PR counts
          can briefly disagree as a repository changes.{" "}
          <a
            href={`${SOURCE}/blob/main/docs/METHODOLOGY.md`}
            target="_blank"
            rel="noreferrer"
          >
            Read the methodology <ArrowUpRight size={12} aria-hidden="true" />
          </a>
        </p>
      </Panel>
    </article>
  );
}

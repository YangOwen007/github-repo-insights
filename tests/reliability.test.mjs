import assert from "node:assert/strict";
import { test } from "node:test";
import { createDemoReport } from "../src/lib/demo.ts";
import { getRepoInsights } from "../src/lib/github.ts";
import { createReportStore } from "../src/lib/report-store.ts";
import { reportToMarkdown } from "../src/lib/report-export.ts";
import { getAverageMergeHours, withinDays, DAY } from "../src/lib/metrics.ts";
import { repoInsightResponseSchema } from "../src/lib/schemas.ts";

// API fixtures are intentionally synthetic. No tests need a GitHub token or network.
const now = new Date().toISOString();
const metadata = {
  id: 1,
  name: "sample",
  full_name: "example/sample",
  description: null,
  html_url: "https://github.com/example/sample",
  stargazers_count: 1,
  forks_count: 0,
  open_issues_count: 3,
  watchers_count: 1,
  language: null,
  default_branch: "main",
  created_at: now,
  updated_at: now,
  pushed_at: now,
  size: 1,
  archived: false,
  forks: 0,
  visibility: "public",
  private: false,
  owner: {
    login: "example",
    avatar_url: "https://avatars.githubusercontent.com/u/1",
    html_url: "https://github.com/example",
  },
};
function commit(index) {
  return {
    sha: `sha-${index}`,
    html_url: "https://github.com/example/sample/commit/1",
    commit: { message: "Example", author: null, committer: { date: now } },
    author: null,
  };
}
async function fixture(handler, work) {
  const original = globalThis.fetch;
  globalThis.fetch = async (url, options) => {
    if (url.endsWith("/sample")) return Response.json(metadata);
    const custom = await handler(url, options);
    if (custom) return custom;
    return Response.json(url.includes("/languages") ? {} : []);
  };
  try {
    await work();
  } finally {
    globalThis.fetch = original;
  }
}

test("an optional outage preserves usable sections and never fabricates zero counts", async () => {
  await fixture(
    async (url) =>
      url.includes("/languages") ||
      url.includes("/pulls?state=open") ||
      url.includes("/commits")
        ? new Response(null, { status: 500 })
        : null,
    async () => {
      const report = repoInsightResponseSchema.parse(
        await getRepoInsights("example/sample"),
      );
      assert.equal(report.repo.stars, 1);
      assert.equal(report.sections.languages.available, false);
      assert.equal(report.sections.contributors.available, true);
      assert.equal(report.derived.commitsLast90Days, null);
      assert.equal(report.collaboration.openIssues, null);
      assert.equal(report.collaboration.openPullRequests, null);
      assert.deepEqual(report.commitActivity, []);
    },
  );
});

test("invalid optional payloads are isolated without leaking validation internals", async () => {
  await fixture(
    async (url) =>
      url.includes("/events")
        ? Response.json([{ secret: "should not be exposed" }])
        : null,
    async () => {
      const report = await getRepoInsights("example/sample");
      assert.equal(report.sections.events.available, false);
      assert.equal(report.sections.commits.available, true);
      assert.ok(!JSON.stringify(report).includes("should not be exposed"));
    },
  );
});

test("commit pagination follows bounded page numbers and deduplicates overlapping pages", async () => {
  const pages = [];
  await fixture(
    async (url) => {
      if (!url.includes("/commits")) return null;
      const parsed = new URL(url);
      assert.ok(parsed.searchParams.get("since"));
      const page = Number(parsed.searchParams.get("page"));
      pages.push(page);
      return Response.json(
        page === 1 ? [commit(1), commit(2)] : [commit(2), commit(3)],
        page === 1
          ? {
              headers: {
                link: '<https://api.github.com/repos/example/sample/commits?page=2>; rel="next"',
              },
            }
          : undefined,
      );
    },
    async () => {
      const report = await getRepoInsights("example/sample");
      assert.deepEqual(pages, [1, 2]);
      assert.equal(report.sampling.commits, 3);
      assert.equal(report.sampling.commitPages, 2);
      assert.equal(report.sampling.commitsComplete, true);
    },
  );
});

test("500-commit budget is explicit and unfetched weeks become unknown", async () => {
  let calls = 0;
  await fixture(
    async (url) => {
      if (!url.includes("/commits")) return null;
      const page = ++calls;
      return Response.json(
        Array.from({ length: 100 }, (_, index) => commit(page * 100 + index)),
        {
          headers: {
            link: '<https://api.github.com/repos/example/sample/commits?page=99>; rel="next"',
          },
        },
      );
    },
    async () => {
      const report = await getRepoInsights("example/sample");
      assert.equal(calls, 5);
      assert.equal(report.sampling.commits, 500);
      assert.equal(report.sampling.commitsComplete, false);
      assert.ok(report.commitActivity.some((week) => week.commits === null));
      assert.equal(report.derived.commitsLast90Days, 500);
      assert.match(report.sections.commits.message, /lower bounds/);
    },
  );
});

test("later-page failure retains earlier commits with incomplete coverage", async () => {
  await fixture(
    async (url) => {
      if (!url.includes("/commits")) return null;
      return new URL(url).searchParams.get("page") === "1"
        ? Response.json([commit(1)], {
            headers: {
              link: '<https://api.github.com/repos/example/sample/commits?page=2>; rel="next"',
            },
          })
        : new Response(null, { status: 429 });
    },
    async () => {
      const report = await getRepoInsights("example/sample");
      assert.equal(report.sections.commits.available, true);
      assert.equal(report.sampling.commits, 1);
      assert.equal(report.sampling.commitsComplete, false);
      assert.match(report.sections.commits.message, /later commit page/);
    },
  );
});

test("future and invalid dates do not contribute to recent activity", () => {
  const clock = new Date("2026-12-23T00:00:00Z");
  assert.equal(withinDays("2026-12-24T00:00:00Z", 30, clock), false);
  assert.equal(withinDays("invalid", 30, clock), false);
  assert.equal(
    withinDays(new Date(clock.getTime() - 30 * DAY).toISOString(), 30, clock),
    true,
  );
  assert.equal(
    getAverageMergeHours(
      [
        {
          created_at: "2026-12-23T00:00:00Z",
          merged_at: "2026-12-22T00:00:00Z",
        },
      ],
      clock,
    ),
    null,
  );
});

test("report store coalesces concurrent loads and expires settled entries", async () => {
  let time = 0;
  let loads = 0;
  let release;
  const gate = new Promise((resolve) => {
    release = resolve;
  });
  const store = createReportStore(10, 2, () => time);
  const load = async () => {
    loads++;
    await gate;
    return { id: loads };
  };
  const first = store.get("repo", load);
  const second = store.get("repo", load);
  release();
  assert.equal((await first).cache, "MISS");
  assert.equal((await second).cache, "COALESCED");
  assert.equal(loads, 1);
  assert.equal((await store.get("repo", load)).cache, "HIT");
  time = 11;
  assert.equal((await store.get("repo", load)).cache, "MISS");
  assert.equal(loads, 2);
});

test("cache retries rejected loads and evicts the oldest entry at capacity", async () => {
  const store = createReportStore(100, 1, () => 0);
  await assert.rejects(
    store.get("a", async () => {
      throw new Error("offline");
    }),
  );
  assert.equal((await store.get("a", async () => 1)).cache, "MISS");
  await store.get("b", async () => 2);
  assert.equal((await store.get("a", async () => 3)).cache, "MISS");
});

test("demo is schema-valid, numerically consistent, and exportable without masking provenance", () => {
  const report = repoInsightResponseSchema.parse(createDemoReport());
  assert.equal(report.source, "demo");
  assert.equal(
    report.commitActivity.reduce((sum, week) => sum + week.commits, 0),
    report.derived.commitsLast90Days,
  );
  const markdown = reportToMarkdown(report);
  assert.match(markdown, /Synthetic demonstration/);
  assert.match(markdown, /not real GitHub measurements/);
  assert.match(markdown, /Coverage and limitations/);
});

test("export escapes injected Markdown and preserves unknown values", () => {
  const report = createDemoReport();
  report.languageBreakdown[0].name =
    "<script>alert(1)</script>\n[click](javascript:bad)";
  report.commitActivity[0].commits = null;
  report.sampling.commitsComplete = false;
  const markdown = reportToMarkdown(report);
  assert.ok(!markdown.includes("<script>"));
  assert.ok(!markdown.includes("[click]"));
  assert.match(markdown, /Unknown \(outside fetched coverage\)/);
  assert.match(markdown, /lower bounds/);
});

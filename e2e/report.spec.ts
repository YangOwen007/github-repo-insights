import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { createDemoReport } from "../src/lib/demo";

// Stub image optimization too, so mocked live reports never need external avatar access.
test.beforeEach(async ({ page }) => {
  await page.route("**/_next/image?**", (route) =>
    route.fulfill({
      contentType: "image/png",
      body: Buffer.from(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jr1UAAAAASUVORK5CYII=",
        "base64",
      ),
    }),
  );
});

test("copied sample links retain synthetic report identity", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/");
  await page.getByRole("button", { name: "Copy report link" }).click();
  await expect(page.getByRole("status")).toContainText("Report link copied");
  const link = await page.evaluate(() => navigator.clipboard.readText());
  expect(new URL(link).searchParams.get("demo")).toBe("1");
  await page.goto(link);
  await expect(
    page.getByText(
      "Synthetic data for exploration. Not real GitHub measurements.",
    ),
  ).toBeVisible();
});

test("sample works with no API requests and has no detected WCAG A/AA violations", async ({
  page,
}) => {
  let requests = 0;
  await page.route("**/api/insights?**", (route) => {
    requests++;
    return route.abort();
  });
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "example/field-notes" }),
  ).toBeVisible();
  await expect(
    page.getByText(
      "Synthetic data for exploration. Not real GitHub measurements.",
    ),
  ).toBeVisible();
  await page.getByText("View weekly commit values", { exact: true }).click();
  await expect(page.getByRole("table")).toContainText("Dec 21, 2026");
  expect(requests).toBe(0);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  const accessibility = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(accessibility.violations).toEqual([]);
});

test("search, partial failure, deep link reload, and browser history preserve report identity", async ({
  page,
}) => {
  const report = createDemoReport();
  report.source = "github";
  report.repo.fullName = "example/live-report";
  report.sections.events = {
    available: false,
    message: "Public events temporarily unavailable.",
  };
  report.recentActivity = [];
  await page.route("**/api/insights?**", (route) =>
    route.fulfill({ json: report }),
  );
  await page.goto("/");
  await page
    .getByLabel("Public repository", { exact: true })
    .fill("example/live-report");
  await page
    .getByRole("button", { name: "Analyze repository", exact: true })
    .click();
  await expect(page).toHaveURL(/repo=example%2Flive-report/);
  await expect(
    page.getByRole("heading", { name: "example/live-report" }),
  ).toBeVisible();
  await expect(page.getByText("Live source / partial report")).toBeVisible();
  await expect(
    page.getByText("Public events temporarily unavailable.").first(),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "example/live-report" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Try sample report" }).click();
  await expect(page).toHaveURL(/demo=1/);
  await page.goBack();
  await expect(
    page.getByRole("heading", { name: "example/live-report" }),
  ).toBeVisible();
});

test("not-found and quota failures recover to the sample", async ({ page }) => {
  await page.goto("/");
  for (const [status, error] of [
    [404, "Public repository not found."],
    [429, "GitHub API rate limit reached."],
  ] as const) {
    await page.route("**/api/insights?**", (route) =>
      route.fulfill({ status, json: { error } }),
    );
    await page
      .getByLabel("Public repository", { exact: true })
      .fill("example/missing");
    await page
      .getByRole("button", { name: "Analyze repository", exact: true })
      .click();
    await expect(
      page.getByRole("alert", { name: "Repository report error" }),
    ).toContainText(error);
    await page
      .getByRole("button", { name: "Explore the sample report instead" })
      .click();
    await expect(
      page.getByRole("heading", { name: "example/field-notes" }),
    ).toBeVisible();
    await page.unroute("**/api/insights?**");
  }
});

test("switching to sample cancels a slow request without stale report overwrite", async ({
  page,
}) => {
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/api/insights?**", async (route) => {
    await gate;
    await route
      .fulfill({ json: { ...createDemoReport(), source: "github" } })
      .catch(() => {});
  });
  await page.goto("/");
  await page
    .getByLabel("Public repository", { exact: true })
    .fill("example/slow");
  await page
    .getByRole("button", { name: "Analyze repository", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Building your repository report" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Try sample report" }).click();
  release();
  await expect(
    page.getByText(
      "Synthetic data for exploration. Not real GitHub measurements.",
    ),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "example/field-notes" }),
  ).toBeVisible();
});

test("Markdown download labels synthetic data and includes its coverage", async ({
  page,
}) => {
  await page.goto("/");
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export Markdown" }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe("example-field-notes-report.md");
  const stream = await download.createReadStream();
  const chunks = [];
  for await (const chunk of stream!) chunks.push(chunk);
  const markdown = Buffer.concat(chunks).toString("utf8");
  expect(markdown).toContain("Synthetic demonstration");
  expect(markdown).toContain("Coverage and limitations");
  expect(markdown).toContain("137");
});

test("keyboard navigation exposes focus and report controls", async ({
  page,
}) => {
  await page.goto("/");
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("link", { name: "Skip to report" }),
  ).toBeFocused();
  await page.getByLabel("Public repository", { exact: true }).focus();
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("button", { name: "Analyze repository", exact: true }),
  ).toBeFocused();
});

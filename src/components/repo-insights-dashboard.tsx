"use client";

import Link from "next/link";
import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { ArrowUpRight, GitBranch, Search } from "lucide-react";
import { createDemoReport } from "@/lib/demo";
import { reportToMarkdown } from "@/lib/report-export";
import {
  repoInsightResponseSchema,
  type RepoInsightResponse,
} from "@/lib/schemas";
import { ReportView, SOURCE } from "./report-view";

// This component owns navigation, request cancellation, and user actions; ReportView owns layout.
export function RepoInsightsDashboard() {
  const [repoInput, setRepoInput] = useState("");
  const [report, setReport] = useState<RepoInsightResponse | null>(
    createDemoReport,
  );
  const [isLoading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const activeRequest = useRef<AbortController | null>(null);

  // The URL is the navigation state: copied links and browser back/forward restore the report.
  const restore = useEffectEvent(() => {
    const repo = new URL(window.location.href).searchParams.get("repo");
    if (repo) void fetchInsights(repo, false);
    else showDemo(false);
  });
  useEffect(() => {
    restore();
    const onPopState = () => restore();
    window.addEventListener("popstate", onPopState);
    return () => {
      activeRequest.current?.abort();
      window.removeEventListener("popstate", onPopState);
    };
  }, []);

  function updateUrl(repo?: string) {
    const url = new URL(window.location.href);
    url.search = "";
    if (repo) url.searchParams.set("repo", repo);
    else url.searchParams.set("demo", "1");
    if (url.href !== window.location.href)
      window.history.pushState(null, "", url);
  }

  function showDemo(navigate = true) {
    activeRequest.current?.abort();
    setReport(createDemoReport());
    setLoading(false);
    setError(null);
    setNotice("");
    setRepoInput("");
    if (navigate) updateUrl();
  }

  async function fetchInsights(repo: string, navigate = true) {
    activeRequest.current?.abort();
    const controller = new AbortController();
    activeRequest.current = controller;
    setLoading(true);
    setReport(null);
    setError(null);
    setNotice("");
    setRepoInput(repo);
    try {
      const response = await fetch(
        `/api/insights?repo=${encodeURIComponent(repo)}`,
        { signal: controller.signal },
      );
      const body = await response.json();
      if (!response.ok)
        throw new Error(
          typeof body.error === "string"
            ? body.error
            : "Unable to load this repository.",
        );
      const parsed = repoInsightResponseSchema.safeParse(body);
      if (!parsed.success)
        throw new Error("The report could not be read. Please try again.");
      if (controller.signal.aborted) return;
      setReport(parsed.data);
      setRepoInput(parsed.data.repo.fullName);
      if (navigate) updateUrl(parsed.data.repo.fullName);
    } catch (failure) {
      if (!controller.signal.aborted)
        setError(
          failure instanceof Error
            ? failure.message
            : "Unable to load this repository.",
        );
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void fetchInsights(repoInput.trim());
  }

  async function copyLink() {
    if (!report) return;
    const url = new URL(window.location.href);
    url.search = "";
    url.searchParams.set(
      report.source === "demo" ? "demo" : "repo",
      report.source === "demo" ? "1" : report.repo.fullName,
    );
    try {
      await navigator.clipboard.writeText(url.href);
      setNotice(
        "Report link copied. Live links fetch current data when opened.",
      );
    } catch {
      setNotice(`Report link: ${url.href}`);
    }
  }

  function exportReport() {
    if (!report) return;
    const url = URL.createObjectURL(
      new Blob([reportToMarkdown(report)], {
        type: "text/markdown;charset=utf-8",
      }),
    );
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${report.repo.fullName.replace(/[^a-zA-Z0-9-]/g, "-")}-report.md`;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setNotice("Markdown report exported with source and coverage notes.");
  }

  return (
    <>
      <a href="#main" className="skip-link">
        Skip to report
      </a>
      <header className="site-header">
        <Link href="/" onClick={() => showDemo(false)} className="brand">
          <span className="brand-mark">
            <GitBranch size={20} aria-hidden="true" />
          </span>
          GitHub Repo Insights
        </Link>
        <a
          href={SOURCE}
          target="_blank"
          rel="noreferrer"
          className="source-link"
        >
          View source <ArrowUpRight size={15} aria-hidden="true" />
        </a>
      </header>
      <main id="main" className="dashboard">
        <section className="hero" aria-labelledby="page-title">
          <div>
            <p className="eyebrow">
              <span className="status-dot" />
              PUBLIC REPOSITORY REPORTS
            </p>
            <h1 id="page-title">Activity, with context.</h1>
            <p className="hero-description">
              Understand the work behind a repository. Explore development
              cadence, language composition, and collaboration, with the data
              limits in view.
            </p>
          </div>
          <div className="hero-aside">
            <span>01 / EXPLORE</span>
            <p>
              A useful overview.
              <br />A traceable source.
              <br />
              No sign-in required.
            </p>
          </div>
        </section>

        <form className="search-form" onSubmit={handleSubmit}>
          <label htmlFor="repo-input">Public repository</label>
          <div className="search-row">
            <div className="input-wrap">
              <Search size={18} aria-hidden="true" />
              <input
                id="repo-input"
                value={repoInput}
                onChange={(event) => setRepoInput(event.target.value)}
                placeholder="owner/repo or a GitHub URL"
                maxLength={300}
                required
                autoComplete="off"
                spellCheck={false}
                aria-describedby="repo-help"
              />
            </div>
            <button
              className="button button-primary"
              type="submit"
              disabled={isLoading}
            >
              {isLoading ? "Analyzing..." : "Analyze repository"}
              <ArrowUpRight size={16} aria-hidden="true" />
            </button>
            <button
              className="button button-secondary"
              type="button"
              onClick={() => showDemo()}
            >
              Try sample report
            </button>
          </div>
          <p id="repo-help" className="input-help">
            Public GitHub repositories only. Try{" "}
            <button
              type="button"
              className="text-button"
              disabled={isLoading}
              onClick={() => void fetchInsights("vercel/next.js")}
            >
              vercel/next.js
            </button>{" "}
            or{" "}
            <button
              type="button"
              className="text-button"
              disabled={isLoading}
              onClick={() => void fetchInsights("react/react")}
            >
              react/react
            </button>
            . The sample report works without API access.
          </p>
        </form>

        {error && (
          <div
            role="alert"
            aria-label="Repository report error"
            className="error-state"
          >
            <strong>Report unavailable</strong>
            <p>{error}</p>
            <button
              className="text-button"
              type="button"
              onClick={() => showDemo()}
            >
              Explore the sample report instead
            </button>
          </div>
        )}
        <p className="action-notice" role="status">
          {notice}
        </p>
        {isLoading && (
          <section className="loading-state" role="status">
            <span className="loading-line" />
            <h2>Building your repository report</h2>
            <p>
              Fetching public data and checking coverage. This can take up to 25
              seconds.
            </p>
          </section>
        )}

        {report && (
          <ReportView
            report={report}
            onCopy={() => void copyLink()}
            onExport={exportReport}
          />
        )}
        <footer className="site-footer">
          <span>GitHub Repo Insights / Public data, explained.</span>
          <a
            href={`${SOURCE}/blob/main/SECURITY.md`}
            target="_blank"
            rel="noreferrer"
          >
            Security & privacy <ArrowUpRight size={12} aria-hidden="true" />
          </a>
        </footer>
      </main>
    </>
  );
}

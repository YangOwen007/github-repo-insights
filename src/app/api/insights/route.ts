import { NextRequest, NextResponse } from "next/server";
import {
  getRepoInsights,
  InsightsError,
  normalizeRepoInput,
} from "@/lib/github";
import { acquireRequestBudget } from "@/lib/request-budget";
import { createReportStore } from "@/lib/report-store";
import type { RepoInsightResponse } from "@/lib/schemas";

export const runtime = "nodejs";
export const maxDuration = 30;
const reports = createReportStore<RepoInsightResponse>();

// This route keeps GitHub fetching on the server so the UI only deals with one clean app-level contract.
export async function GET(request: NextRequest) {
  const repoParam = request.nextUrl.searchParams.get("repo");

  if (!repoParam) {
    return NextResponse.json(
      {
        error: "Add a repo query, like /api/insights?repo=vercel/next.js.",
      },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const release = acquireRequestBudget();
  if (!release)
    return NextResponse.json(
      { error: "Too many reports requested. Please try again in a minute." },
      {
        status: 429,
        headers: { "Retry-After": "60", "Cache-Control": "no-store" },
      },
    );
  try {
    const key = normalizeRepoInput(repoParam).fullName.toLowerCase();
    const result = await reports.get(key, () => getRepoInsights(key));

    return NextResponse.json(result.value, {
      headers: { "Cache-Control": "no-store", "X-Report-Cache": result.cache },
    });
  } catch (error) {
    // Never expose raw validation details, upstream payloads, or credentials to clients.
    const message =
      error instanceof InsightsError
        ? error.message
        : "GitHub returned unexpected data. Please try again later.";
    const status = error instanceof InsightsError ? error.status : 502;

    return NextResponse.json(
      {
        error: message,
      },
      { status, headers: { "Cache-Control": "no-store" } },
    );
  } finally {
    release();
  }
}

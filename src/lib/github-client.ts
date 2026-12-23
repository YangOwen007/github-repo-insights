import { repoQuerySchema } from "./schemas.ts";

const API_ORIGIN = "https://api.github.com";

// Only deliberate, sanitized failures may cross the API boundary.
export class InsightsError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export function normalizeRepoInput(rawRepo: string) {
  const parsed = repoQuerySchema.safeParse({ repo: rawRepo });
  const invalid = () =>
    new InsightsError("Use owner/repo or https://github.com/owner/repo.", 400);
  if (!parsed.success) throw invalid();
  let value = parsed.data.repo;
  if (value.includes(":")) {
    let url: URL;
    try {
      url = new URL(value);
    } catch {
      throw invalid();
    }
    if (
      url.protocol !== "https:" ||
      url.hostname !== "github.com" ||
      url.port ||
      url.username ||
      url.password ||
      url.search ||
      url.hash
    )
      throw invalid();
    value = url.pathname.replace(/^\//, "").replace(/\/$/, "");
  }
  const segments = value.split("/");
  if (segments.length !== 2) throw invalid();
  const [owner, rawName] = segments;
  const repo = rawName.replace(/\.git$/, "");
  if (
    !/^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?$/.test(owner) ||
    !/^[a-zA-Z0-9_.-]{1,100}$/.test(repo) ||
    repo === "." ||
    repo === ".."
  )
    throw invalid();
  return { owner, repo, fullName: `${owner}/${repo}` };
}

// Each request has its own timeout inside a shared report deadline. Redirects never leave GitHub.
export async function fetchGitHubJson<T = unknown>(
  path: string,
  signal: AbortSignal,
  emptyStatus?: number,
) {
  let response: Response;
  try {
    let url = new URL(path, API_ORIGIN);
    const requestSignal = AbortSignal.any([signal, AbortSignal.timeout(12000)]);
    for (let redirects = 0; ; redirects++) {
      response = await fetch(url.href, {
        signal: requestSignal,
        redirect: "manual",
        headers: {
          Accept: "application/vnd.github+json",
          "X-GitHub-Api-Version": "2022-11-28",
          ...(process.env.GITHUB_TOKEN
            ? { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` }
            : {}),
        },
        next: { revalidate: 900 },
      });
      if (![301, 302, 307, 308].includes(response.status)) break;
      const location = response.headers.get("location");
      if (!location || redirects >= 3) throw new Error("Invalid redirect");
      const nextUrl = new URL(location, url);
      if (nextUrl.origin !== API_ORIGIN || nextUrl.username || nextUrl.password)
        throw new Error("Invalid redirect");
      url = nextUrl;
    }
  } catch {
    throw new InsightsError(
      "GitHub could not be reached. Please try again shortly.",
      503,
    );
  }

  const remainingValue = response.headers.get("x-ratelimit-remaining");
  const resetValue = Number(response.headers.get("x-ratelimit-reset"));
  const headers = {
    remaining:
      remainingValue !== null && Number.isFinite(Number(remainingValue))
        ? Number(remainingValue)
        : null,
    resetAt:
      resetValue > 0 && Number.isFinite(resetValue)
        ? new Date(resetValue * 1000).toISOString()
        : null,
    link: response.headers.get("link"),
  };
  if (response.status === 404)
    throw new InsightsError(
      "Public repository not found. Check the owner and repo name.",
      404,
    );
  if (
    response.status === 429 ||
    (response.status === 403 &&
      (headers.remaining === 0 || response.headers.has("retry-after")))
  ) {
    throw new InsightsError(
      "GitHub API rate limit reached. Please try again later.",
      429,
    );
  }
  if (response.status === 204 || response.status === emptyStatus)
    return { data: [] as T, headers };
  if (!response.ok)
    throw new InsightsError(
      "GitHub could not provide this section. Please try again later.",
      502,
    );
  try {
    return { data: (await response.json()) as T, headers };
  } catch {
    throw new InsightsError(
      "GitHub returned an unreadable response. Please try again later.",
      502,
    );
  }
}

// per_page=1 makes the final page number equal to the open PR count.
export function getPaginatedCount(link: string | null, fallback: number) {
  for (const part of link?.split(",") ?? []) {
    const match = part.match(/<([^>]+)>;\s*rel="last"/);
    if (match) {
      const count = Number(new URL(match[1]).searchParams.get("page"));
      if (Number.isSafeInteger(count) && count >= 0) return count;
    }
  }
  return fallback;
}

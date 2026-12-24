import { useGitHubSession, type RateLimit } from './session';

const API = 'https://api.github.com';

/** JSON in which every comment also comes as rendered markdown, in `body_html`. */
const JSON_WITH_HTML = 'application/vnd.github.full+json';
/** A pull request as the text of `git diff`. */
export const AS_DIFF = 'application/vnd.github.diff';

export class GitHubError extends Error {
  /** The HTTP status GitHub answered with. */
  readonly status: number;
  /** When the hourly limit starts over, if running out of requests is what went wrong. */
  readonly limitResetsAt: number | null;

  constructor(status: number, message: string, limitResetsAt: number | null) {
    super(message);
    this.name = 'GitHubError';
    this.status = status;
    this.limitResetsAt = limitResetsAt;
  }
}

/** What GitHub answers with when it says no. */
interface Problem {
  message?: string;
  errors?: (string | { message?: string })[];
}

function rateLimitOf(headers: Headers): RateLimit | null {
  const limit = headers.get('x-ratelimit-limit');
  const remaining = headers.get('x-ratelimit-remaining');
  const reset = headers.get('x-ratelimit-reset');
  if (limit === null || remaining === null || reset === null) return null;
  return { limit: Number(limit), remaining: Number(remaining), resetsAt: Number(reset) * 1000 };
}

/** GitHub lets a browser reuse an answer for this long, in milliseconds. */
const REUSED_FOR = 60_000;
/** When something was last written. For a while after that, what the browser kept is out of date. */
let lastWrite = -Infinity;

/** What a request sends, when it writes something. */
interface Sending {
  method: 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
}

async function request(url: string, accept: string, signal?: AbortSignal, sending?: Sending): Promise<Response> {
  const { token, noteRateLimit } = useGitHubSession.getState();
  // Accept is the only header sent without a token, on purpose: it needs no preflight request,
  // so each call is one round trip.
  const headers: Record<string, string> = { Accept: accept };
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(url, {
    headers,
    signal,
    method: sending?.method,
    body: sending?.body === undefined ? undefined : JSON.stringify(sending.body),
    // `no-cache` still lets GitHub say that nothing changed, which costs no request of the hour.
    cache: performance.now() - lastWrite < REUSED_FOR ? 'no-cache' : 'default',
  });
  if (sending) lastWrite = performance.now();
  const rateLimit = rateLimitOf(response.headers);
  if (rateLimit) noteRateLimit(rateLimit);
  if (response.ok) return response;

  const problem: Problem = await response.json().catch(() => ({}));
  const details = (problem.errors ?? [])
    .map(error => (typeof error === 'string' ? error : error.message))
    .filter(Boolean);
  const outOfRequests = (response.status === 403 || response.status === 429) && rateLimit?.remaining === 0;
  throw new GitHubError(
    response.status,
    [problem.message ?? response.statusText, ...details].join('. '),
    outOfRequests ? rateLimit.resetsAt : null,
  );
}

export async function getJson<T>(path: string, signal: AbortSignal): Promise<T> {
  const response = await request(API + path, JSON_WITH_HTML, signal);
  return (await response.json()) as T;
}

export async function getText(path: string, accept: string, signal: AbortSignal): Promise<string> {
  const response = await request(API + path, accept, signal);
  return response.text();
}

const NEXT_PAGE = /<([^>]+)>;\s*rel="next"/;

/** Every item of a list GitHub sends in pages, a hundred at a time. */
export async function getAllPages<T>(path: string, signal: AbortSignal): Promise<T[]> {
  const items: T[] = [];
  let url: string | undefined = `${API}${path}?per_page=100`;
  while (url) {
    const response: Response = await request(url, JSON_WITH_HTML, signal);
    items.push(...((await response.json()) as T[]));
    url = NEXT_PAGE.exec(response.headers.get('Link') ?? '')?.[1];
  }
  return items;
}

/** Writes something to GitHub, and answers with its answer. Needs a token. */
export function send(method: Sending['method'], path: string, body?: unknown): Promise<Response> {
  return request(API + path, JSON_WITH_HTML, undefined, { method, body });
}

/** Asks GitHub's GraphQL API, for the few things its REST API does not have. Needs a token. */
export async function graphql<T>(query: string, variables: Record<string, unknown>): Promise<T> {
  const response = await send('POST', '/graphql', { query, variables });
  const { data, errors } = (await response.json()) as { data: T; errors?: { message: string }[] };
  // GraphQL says OK to a request it refuses, and puts the reason in the answer.
  if (errors?.length) throw new GitHubError(response.status, errors[0].message, null);
  return data;
}

import { Octokit } from '@octokit/core';
import { paginateRest } from '@octokit/plugin-paginate-rest';
import { useTokenStore } from './tokenStore';

/** GitHub lets a browser reuse an answer for this long, in milliseconds. */
const REUSED_FOR = 60_000;
/** When something was last written. For a while after that, what the browser kept is out of date. */
let lastWrite = -Infinity;

/** What every request of Octokit goes through. */
async function fetchFromGitHub(url: string, init: RequestInit): Promise<Response> {
  const { token, noteRateLimit } = useTokenStore.getState();
  const headers = new Headers(init.headers);
  // Without it and without a token a request needs no preflight, so it is one round trip and not two.
  headers.delete('user-agent');
  if (token) headers.set('authorization', `Bearer ${token}`);
  const response = await fetch(url, {
    ...init,
    headers,
    // `no-cache` still lets GitHub say that nothing changed, which costs no request of the hour.
    cache: performance.now() - lastWrite < REUSED_FOR ? 'no-cache' : 'default',
  });
  if (init.method !== 'GET') lastWrite = performance.now();
  noteRateLimit(response.headers);
  return response;
}

/**
 * GitHub's API. Requests are written as in its documentation, and typed by it:
 * `github.request('GET /repos/{owner}/{repo}/pulls/{pull_number}', { ... })`.
 */
export const github = new (Octokit.plugin(paginateRest))({ request: { fetch: fetchFromGitHub } });

/** Asks for comments and descriptions as rendered markdown too, in `body_html`. */
export const WITH_HTML = { format: 'full' };

/** Every item of a list GitHub sends in pages, a hundred at a time. */
export function listAll<T>(url: string, parameters: Record<string, unknown>, signal: AbortSignal): Promise<T[]> {
  return github.paginate<T>({
    method: 'GET',
    url,
    ...parameters,
    per_page: 100,
    mediaType: WITH_HTML,
    request: { signal },
  });
}

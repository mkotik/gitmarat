import type { PullRequestRef } from './types';

export type PullRequestTab = 'conversation' | 'commits' | 'files';

/** The URL of a pull request's tab. They are GitHub's: Conversation has nothing after the number. */
export function pullRequestPath({ owner, repo, number }: PullRequestRef, tab: PullRequestTab = 'conversation'): string {
  const conversation = `/${owner}/${repo}/pull/${number}`;
  return tab === 'conversation' ? conversation : `${conversation}/${tab}`;
}

const PULL_REQUEST_PATH = /^\/([\w.-]+)\/([\w.-]+)\/pull\/(\d+)(?:\/(commits|files|changes))?\/?$/;
const SHORTHAND = /^([\w.-]+)\/([\w.-]+)#(\d+)$/;

/**
 * The path in this app for a pull request given as a GitHub link, as a path, or as
 * `owner/repo#123`. Null for anything else. This app's paths are GitHub's, so a link carries
 * over as it is: its tab and its `#diff-` fragment still mean the same thing here.
 */
export function pullRequestPathFrom(input: string): string | null {
  const text = input.trim();
  const shorthand = SHORTHAND.exec(text);
  if (shorthand) return `/${shorthand[1]}/${shorthand[2]}/pull/${shorthand[3]}`;

  const link = /^https?:\/\//.test(text)
    ? text
    : `https://github.com/${text.replace(/^\/|^(www\.)?github\.com\//, '')}`;
  const url = URL.parse(link);
  const path = url && PULL_REQUEST_PATH.exec(url.pathname);
  if (!url || !path) return null;
  const [, owner, repo, number, tab] = path;
  // GitHub has begun to call the files tab `changes`. Both mean the same tab.
  const tabPart = tab === undefined ? '' : tab === 'changes' ? '/files' : `/${tab}`;
  return `/${owner}/${repo}/pull/${number}${tabPart}${url.hash}`;
}

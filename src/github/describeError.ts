import { RequestError } from '@octokit/request-error';

export interface GitHubProblem {
  /** The HTTP status GitHub answered with, or null when it did not answer. */
  status: number | null;
  /** What went wrong, in GitHub's words. */
  message: string;
  /** When the hourly limit starts over, if running out of requests is what went wrong. */
  limitResetsAt: Date | null;
}

/** What GitHub answers with when it says no. */
interface Refusal {
  message?: string;
  errors?: (string | { message?: string })[];
}

/** Reads what went wrong out of an error of Octokit, or of any other. */
export function describeError(error: unknown): GitHubProblem {
  if (!(error instanceof RequestError) || !error.response)
    return { status: null, message: error instanceof Error ? error.message : String(error), limitResetsAt: null };
  const { status, headers } = error.response;
  const { message, errors = [] } = (error.response.data ?? {}) as Refusal;
  const reasons = errors.map(each => (typeof each === 'string' ? each : each.message)).filter(Boolean);
  const outOfRequests = (status === 403 || status === 429) && headers['x-ratelimit-remaining'] === '0';
  return {
    status,
    message: [message ?? error.message, ...reasons].join('. '),
    limitResetsAt: outOfRequests ? new Date(Number(headers['x-ratelimit-reset']) * 1000) : null,
  };
}

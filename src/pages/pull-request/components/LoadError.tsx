import { GitHubError } from '@/github/client';
import { timeOfDayAt } from '@/lib/time';

interface Problem {
  headline: string;
  explanation: string;
}

function problemOf(error: Error): Problem {
  if (!(error instanceof GitHubError)) return { headline: 'Could not reach GitHub', explanation: error.message };
  if (error.limitResetsAt !== null) {
    return {
      headline: 'Out of GitHub requests for this hour',
      explanation: `GitHub counts requests by the hour: 60 without a token, 5,000 with one. The count starts over at ${timeOfDayAt(error.limitResetsAt)}. To carry on now, add a token with the GitHub token button at the top.`,
    };
  }
  if (error.status === 404) {
    return {
      headline: 'Nothing here on GitHub',
      explanation:
        'There is no pull request at this address, or it is in a private repository. To open private repositories, add a token with the GitHub token button at the top.',
    };
  }
  if (error.status === 401) {
    return {
      headline: 'GitHub did not accept the token',
      explanation: 'The saved token is wrong or has expired. Replace it with the GitHub token button at the top.',
    };
  }
  return { headline: 'GitHub could not answer', explanation: error.message };
}

interface LoadErrorProps {
  error: Error;
  onRetry: () => void;
}

/** What went wrong loading from GitHub, in words, with a way to try again. */
export function LoadError({ error, onRetry }: LoadErrorProps) {
  const problem = problemOf(error);
  return (
    <div className="notice" role="alert">
      <h1>{problem.headline}</h1>
      <p>{problem.explanation}</p>
      <button className="button" type="button" onClick={onRetry}>
        Try again
      </button>
    </div>
  );
}

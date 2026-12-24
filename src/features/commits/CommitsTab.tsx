import { GitCommitIcon } from '@primer/octicons-react';
import { useQuery } from '@tanstack/react-query';
import { LoadError } from '@/components/LoadError';
import { StatusMessage } from '@/components/StatusMessage';
import { commitsQuery } from '@/github/queries';
import type { PullRequestRef } from '@/github/types';
import { CommitRow } from './CommitRow';
import { groupCommitsByDay } from './groupCommitsByDay';
import './CommitsTab.css';

interface CommitsTabProps {
  pullRequestRef: PullRequestRef;
}

/** The second tab: every commit of the pull request, oldest first, under the day it was made. */
export function CommitsTab({ pullRequestRef }: CommitsTabProps) {
  const { data: commits, error, refetch } = useQuery(commitsQuery(pullRequestRef));
  if (error) return <LoadError error={error} onRetry={() => void refetch()} />;
  if (!commits) return <StatusMessage>Loading commits</StatusMessage>;

  return (
    <div className="commits page-column">
      {groupCommitsByDay(commits).map(({ day, commits: commitsThatDay }) => (
        <section key={day} className="commit-day">
          <h2>
            <GitCommitIcon />
            Commits on {day}
          </h2>
          <ol className="commit-list">
            {commitsThatDay.map(commit => (
              <CommitRow key={commit.sha} commit={commit} />
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}

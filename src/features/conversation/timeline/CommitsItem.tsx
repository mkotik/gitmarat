import { GitCommitIcon } from '@primer/octicons-react';
import { Avatar } from '@/components/Avatar';
import type { CommitEntry } from '@/features/conversation/buildTimeline';

interface CommitsItemProps {
  commits: CommitEntry[];
}

/** Commits pushed one after another: a line each, with the author, the title and the short SHA. */
export function CommitsItem({ commits }: CommitsItemProps) {
  return (
    <ol className="timeline-commits">
      {commits.map(commit => (
        <li key={commit.sha} className="timeline-commit">
          <GitCommitIcon className="timeline-commit-icon" />
          {commit.author && <Avatar user={commit.author} size={20} />}
          <a className="timeline-commit-title mono" href={commit.url}>
            {commit.title}
          </a>
          <a className="mono muted" href={commit.url}>
            {commit.sha.slice(0, 7)}
          </a>
        </li>
      ))}
    </ol>
  );
}

import { useState } from 'react';
import type { Commit } from '@/github/types';
import { Avatar } from '../components/Avatar';
import { CopyButton } from '../components/CopyButton';
import { RelativeTime } from '../components/RelativeTime';
import { UserName } from '../components/UserName';

interface CommitRowProps {
  commit: Commit;
}

/** One commit: its title, who committed it and when, and its SHA at the right. */
export function CommitRow({ commit }: CommitRowProps) {
  const [descriptionOpen, setDescriptionOpen] = useState(false);
  const { message, committer, verification } = commit.commit;
  const titleEnd = message.indexOf('\n');
  const title = titleEnd === -1 ? message : message.slice(0, titleEnd);
  const description = titleEnd === -1 ? '' : message.slice(titleEnd).trim();

  return (
    <li className="commit-row">
      <div className="commit-row-message">
        <p className="commit-title">
          <a href={commit.html_url}>{title}</a>
          {description && (
            <button
              className="commit-description-toggle"
              type="button"
              aria-expanded={descriptionOpen}
              aria-label="Show description"
              onClick={() => setDescriptionOpen(!descriptionOpen)}
            >
              …
            </button>
          )}
        </p>
        {descriptionOpen && <pre className="commit-description">{description}</pre>}
        <p className="commit-author">
          {commit.author ? (
            <>
              <Avatar user={commit.author} size={20} /> <UserName user={commit.author} />
            </>
          ) : (
            <strong>{commit.commit.author.name}</strong>
          )}{' '}
          committed <RelativeTime iso={committer.date} />
        </p>
      </div>
      <div className="commit-row-sha">
        {verification?.verified && <span className="label commit-verified">Verified</span>}
        <a className="mono" href={commit.html_url}>
          {commit.sha.slice(0, 7)}
        </a>
        <CopyButton text={commit.sha} label="Copy full SHA" />
      </div>
    </li>
  );
}

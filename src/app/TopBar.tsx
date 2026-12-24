import { GitMergeIcon, KeyIcon, MarkGithubIcon } from '@primer/octicons-react';
import { Link, useLocation, useParams } from 'react-router';
import { GitHubTokenDialog } from '@/features/github-token/GitHubTokenDialog';
import { openTokenDialog } from '@/features/github-token/openTokenDialog';
import './TopBar.css';

/** The bar across the top: home, the repository the page is in, and the way out to GitHub. */
export function TopBar() {
  const { owner, repo } = useParams();
  const location = useLocation();

  return (
    <header className="top-bar">
      <Link className="top-bar-home" to="/" aria-label="gitmarat home">
        <GitMergeIcon size={24} />
      </Link>
      {owner && repo ? (
        <nav className="top-bar-repository" aria-label="Repository">
          <a href={`https://github.com/${owner}`}>{owner}</a>
          <span className="muted">/</span>
          <a href={`https://github.com/${owner}/${repo}`}>
            <strong>{repo}</strong>
          </a>
        </nav>
      ) : (
        <strong>gitmarat</strong>
      )}

      <div className="top-bar-actions">
        {owner && repo && (
          // This app's paths are GitHub's, so the same page there is the same path.
          <a className="button" href={`https://github.com${location.pathname}${location.hash}`}>
            <MarkGithubIcon />
            Open on GitHub
          </a>
        )}
        <button className="button" type="button" onClick={openTokenDialog}>
          <KeyIcon />
          GitHub token
        </button>
      </div>
      <GitHubTokenDialog />
    </header>
  );
}

import { useState, type SubmitEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { pullRequestPathFrom } from '@/github/pullRequestLink';
import { useDocumentTitle } from '@/shared/useDocumentTitle';
import './HomePage.css';

/** The front page: a box to paste a pull request link into. */
export function HomePage() {
  const navigate = useNavigate();
  const [notUnderstood, setNotUnderstood] = useState(false);
  useDocumentTitle('gitmarat');

  function openPullRequest(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    const path = pullRequestPathFrom(new FormData(event.currentTarget).get('link') as string);
    setNotUnderstood(path === null);
    if (path !== null) void navigate(path);
  }

  return (
    <main className="notice home">
      <h1>Review a pull request</h1>
      <p>
        Paste a GitHub pull request link. Or take any pull request on GitHub and change <code>github.com</code> in its
        address to <code>gitmarat.com</code>.
      </p>
      <form className="home-form" onSubmit={openPullRequest}>
        <input
          className="text-input"
          name="link"
          placeholder="https://github.com/owner/repo/pull/123"
          aria-label="Pull request link"
          aria-invalid={notUnderstood}
          autoComplete="off"
          spellCheck={false}
          autoFocus
        />
        <button className="button primary" type="submit">
          Open
        </button>
      </form>
      {notUnderstood && (
        <p className="home-error" role="alert">
          That is not a pull request link. It can also be written as owner/repo#123.
        </p>
      )}
      <p>
        For example <Link to="/ollama/ollama/pull/20855">ollama/ollama#20855</Link>
      </p>
    </main>
  );
}

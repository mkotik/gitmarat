import type { SubmitEvent } from 'react';
import { queryClient } from '@/github/queryClient';
import { useGitHubSession } from '@/github/session';
import { timeOfDayAt } from '@/lib/time';
import { TOKEN_DIALOG_ID } from '@/shared/openTokenDialog';
import './GitHubTokenDialog.css';

/** Where the user gives the app a GitHub token, and sees how many requests are left this hour. */
export function GitHubTokenDialog() {
  const token = useGitHubSession(session => session.token);
  const rateLimit = useGitHubSession(session => session.rateLimit);
  const setToken = useGitHubSession(session => session.setToken);

  /** Everything on screen was loaded as whoever the old token said. Load it again as the new one. */
  function changeToken(next: string | null): void {
    setToken(next);
    void queryClient.invalidateQueries();
  }

  function saveToken(event: SubmitEvent<HTMLFormElement>): void {
    const entered = new FormData(event.currentTarget).get('token') as string;
    changeToken(entered.trim() || null);
  }

  return (
    <dialog id={TOKEN_DIALOG_ID} className="token-dialog">
      {/* A form with method="dialog" closes the dialog when it is sent. */}
      <form method="dialog" onSubmit={saveToken}>
        <h2>GitHub access token</h2>
        <p>
          Without a token GitHub allows 60 requests an hour from your network, which is twelve pull requests. A personal
          access token raises that to 5,000, opens your private repositories, and lets you comment and review.
        </p>
        <p>
          To comment on any public pull request, make a classic token and tick <code>public_repo</code>. For private
          repositories tick <code>repo</code>.
        </p>
        <p>The token is kept in this browser and sent only to api.github.com.</p>
        <input
          // A new box each time the token changes, so it never shows one that was removed.
          key={token}
          className="text-input"
          name="token"
          type="password"
          defaultValue={token ?? ''}
          placeholder="ghp_..."
          aria-label="Personal access token"
          autoComplete="off"
          spellCheck={false}
        />
        <p className="token-dialog-status">
          {rateLimit
            ? `${rateLimit.remaining.toLocaleString('en-US')} of ${rateLimit.limit.toLocaleString('en-US')} requests left. The count starts over at ${timeOfDayAt(rateLimit.resetsAt)}.`
            : 'No requests made yet.'}{' '}
          <a
            href="https://github.com/settings/tokens/new?scopes=public_repo&description=gitmarat"
            target="_blank"
            rel="noreferrer"
          >
            Create a token on GitHub
          </a>
        </p>
        <div className="token-dialog-actions">
          {token && (
            <button
              className="button"
              type="button"
              onClick={event => {
                changeToken(null);
                event.currentTarget.closest('dialog')?.close();
              }}
            >
              Remove token
            </button>
          )}
          <button className="button" type="button" onClick={event => event.currentTarget.closest('dialog')?.close()}>
            Cancel
          </button>
          <button className="button primary" type="submit">
            Save
          </button>
        </div>
      </form>
    </dialog>
  );
}

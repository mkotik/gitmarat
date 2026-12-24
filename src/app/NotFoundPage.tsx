import { Link } from 'react-router';

/** Shown for any URL that is not a page of the app. */
export function NotFoundPage() {
  return (
    <main className="notice">
      <title>Page not found · gitmarat</title>
      <h1>Page not found</h1>
      <p>
        gitmarat opens pull requests at the address GitHub gives them: <code>/owner/repo/pull/123</code>, with{' '}
        <code>/commits</code> or <code>/files</code> after it for the other two tabs.
      </p>
      <Link className="button" to="/">
        Open a pull request
      </Link>
    </main>
  );
}

import { Link } from 'react-router';
import { useDocumentTitle } from '@/shared/useDocumentTitle';

/** Shown for any URL that is not a page of the app. */
export function NotFoundPage() {
  useDocumentTitle('Page not found · gitmarat');
  return (
    <main className="notice">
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

import { createBrowserRouter } from 'react-router';
import { HomePage } from '@/features/home/HomePage';
import { ChangesRedirect } from '@/features/pull-request/ChangesRedirect';
import { PullRequestPage } from '@/features/pull-request/PullRequestPage';
import { AppShell } from './AppShell';
import { NotFoundPage } from './NotFoundPage';

/*
 * Every URL of the app. They are GitHub's own, so a GitHub link opens here with its host
 * swapped for this one:
 *
 *   /                                    paste a pull request link
 *   /:owner/:repo/pull/:number           Conversation
 *   /:owner/:repo/pull/:number/commits   Commits
 *   /:owner/:repo/pull/:number/files     Files changed (GitHub's newer links say /changes)
 *
 * The three tabs are one route on purpose: moving between them keeps the page mounted, and
 * each tab stays as it was left.
 */
export const router = createBrowserRouter([
  {
    element: <AppShell />,
    children: [
      { index: true, element: <HomePage /> },
      { path: ':owner/:repo/pull/:number/changes', element: <ChangesRedirect /> },
      { path: ':owner/:repo/pull/:number/:tab?', element: <PullRequestPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);

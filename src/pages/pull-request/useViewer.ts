import { useQuery } from '@tanstack/react-query';
import { useGitHubSession } from '@/github/session';
import type { User } from '@/github/types';
import { viewerQuery } from './pullRequestQueries';

/** Who is reading, going by their token. Undefined without one, and until GitHub has said. */
export function useViewer(): User | undefined {
  const signedIn = useGitHubSession(session => session.token !== null);
  const { data } = useQuery({ ...viewerQuery, enabled: signedIn });
  return signedIn ? data : undefined;
}

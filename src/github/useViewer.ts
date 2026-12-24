import { useQuery } from '@tanstack/react-query';
import { viewerQuery } from './queries';
import { useSignedIn } from './tokenStore';
import type { User } from './types';

/** Who is reading, going by their token. Undefined without one, and until GitHub has said. */
export function useViewer(): User | undefined {
  const signedIn = useSignedIn();
  const { data } = useQuery({ ...viewerQuery, enabled: signedIn });
  return signedIn ? data : undefined;
}

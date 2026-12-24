import { Navigate, useLocation, useParams } from 'react-router';

/** GitHub's newer links call the files tab `/changes`. Here it is `/files`, and this sends them on. */
export function ChangesRedirect() {
  const { owner, repo, number } = useParams();
  const { hash } = useLocation();
  return <Navigate replace to={{ pathname: `/${owner}/${repo}/pull/${number}/files`, hash }} />;
}

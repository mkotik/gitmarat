import type { User } from '@/github/types';

interface UserNameProps {
  user: User;
}

/** A login that links to the account on GitHub. A bot's login loses its `[bot]` and gains a label. */
export function UserName({ user }: UserNameProps) {
  const bot = user.type === 'Bot';
  return (
    <>
      <a className="user-name" href={user.html_url}>
        {bot ? user.login.replace(/\[bot\]$/, '') : user.login}
      </a>
      {bot && <span className="label">bot</span>}
    </>
  );
}

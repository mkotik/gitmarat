import type { User } from '@/github/types';

interface AvatarProps {
  user: User;
  /** Width and height on screen, in pixels. */
  size: number;
}

export function Avatar({ user, size }: AvatarProps) {
  // Twice the size, for sharp screens. GitHub scales the picture on its side.
  const source = `${user.avatar_url}${user.avatar_url.includes('?') ? '&' : '?'}s=${size * 2}`;
  return (
    <img
      className="avatar"
      src={source}
      width={size}
      height={size}
      alt={`@${user.login}`}
      loading="lazy"
      decoding="async"
    />
  );
}

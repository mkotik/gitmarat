import { useEffect, useLayoutEffect, useRef } from 'react';
import type { PullRequestTab } from '@/github/pullRequestUrl';

/**
 * The tabs share the window's scrollbar, so each tab's place on it is remembered here and put
 * back when the tab opens again. A tab opened for the first time starts at the top.
 */
export function useScrollPerTab(tab: PullRequestTab): void {
  const open = useRef(tab);
  const positions = useRef(new Map<PullRequestTab, number>());

  useEffect(() => {
    const remember = () => positions.current.set(open.current, window.scrollY);
    window.addEventListener('scroll', remember, { passive: true });
    return () => window.removeEventListener('scroll', remember);
  }, []);

  // Before the browser paints the tab, so it is never seen at the wrong place.
  useLayoutEffect(() => {
    if (open.current === tab) return;
    open.current = tab;
    window.scrollTo(0, positions.current.get(tab) ?? 0);
  }, [tab]);
}

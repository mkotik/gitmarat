import type { ReactNode } from 'react';

interface TabPaneProps {
  /** Whether this is the tab on screen. */
  open: boolean;
  children: ReactNode;
}

/**
 * Holds one tab. All three tabs are in the page at once and only the open one is drawn, so
 * opening a tab shows something already built, and going back to one finds it as it was left.
 *
 * A closed pane is hidden with `content-visibility: hidden` (PullRequest.css), not with
 * `display: none`: the browser then keeps the pane's layout, and showing it again costs a few
 * milliseconds where `display: none` cost about a hundred on a large diff. For the same reason
 * the panes are not React `Activity` boundaries, which hide with `display: none`.
 *
 * What the browser skips it also keeps from the keyboard, from find and from screen readers,
 * so a closed pane needs no `inert`. Adding it restyles every element inside on each switch.
 */
export function TabPane({ open, children }: TabPaneProps) {
  return (
    <div className="tab-pane" data-open={open}>
      {children}
    </div>
  );
}

import type { ReactNode } from 'react';

interface TabStatusProps {
  children: ReactNode;
}

/** A line in place of a tab's content while it loads, or when there is none. */
export function TabStatus({ children }: TabStatusProps) {
  return (
    <p className="tab-status" role="status">
      {children}
    </p>
  );
}

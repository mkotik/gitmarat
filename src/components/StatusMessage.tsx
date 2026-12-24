import type { ReactNode } from 'react';

interface StatusMessageProps {
  children: ReactNode;
}

/** A line in place of a tab's content while it loads, or when there is none. */
export function StatusMessage({ children }: StatusMessageProps) {
  return (
    <p className="tab-status" role="status">
      {children}
    </p>
  );
}

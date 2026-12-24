import { ChevronDownIcon } from '@primer/octicons-react';
import type { ReactNode } from 'react';

interface SidebarPaneProps {
  title: string;
  /** Beside the title: what the pane is about just now. */
  about?: string;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}

/** A pane of the sidebar. A click on its heading closes it and leaves its height to the other. */
export function SidebarPane({ title, about, open, onToggle, children }: SidebarPaneProps) {
  return (
    <section className="sidebar-pane" data-open={open}>
      <button className="sidebar-pane-heading" type="button" aria-expanded={open} onClick={onToggle}>
        <ChevronDownIcon />
        {title}
        {about && <small>{about}</small>}
      </button>
      <div className="sidebar-pane-content" hidden={!open}>
        {children}
      </div>
    </section>
  );
}

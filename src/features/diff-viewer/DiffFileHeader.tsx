import { ChevronDownIcon, ChevronRightIcon, CommentIcon } from '@primer/octicons-react';
import type { ReactNode } from 'react';
import { CopyButton } from '@/components/CopyButton';
import { DiffStat } from '@/components/DiffStat';
import { useDiffView } from './diffViewStore';
import { notePlace } from './goTo';
import type { Diff, DiffFile } from './openDiff';
import './DiffFileHeader.css';

interface DiffFileHeaderProps {
  diff: Diff;
  file: DiffFile;
  /** What hangs from the bar, over the code: the find bar. */
  children: ReactNode;
}

/** The bar on top of a file's diff, which stays in view while the file scrolls under it. */
export function DiffFileHeader({ diff, file, children }: DiffFileHeaderProps) {
  const { path, previousPath, additions, deletions, note } = file;
  const collapsed = useDiffView(diff, view => view.collapsed.has(path));
  const anchor = useDiffView(diff, view => view.anchors.get(path));
  const setCollapsed = useDiffView(diff, view => view.setCollapsed);
  const compose = useDiffView(diff, view => view.compose);
  const collapseLabel = collapsed ? 'Expand file' : 'Collapse file';

  return (
    <header className="file-header">
      <button
        className="button icon"
        type="button"
        aria-expanded={!collapsed}
        aria-label={collapseLabel}
        title={collapseLabel}
        onClick={() => setCollapsed(path, !collapsed)}
      >
        {collapsed ? <ChevronRightIcon /> : <ChevronDownIcon />}
      </button>
      <a
        className="file-header-path"
        href={anchor && `#${anchor}`}
        title={path}
        onClick={event => {
          // With a modifier it is a link like any other.
          if (event.metaKey || event.ctrlKey || event.shiftKey) return;
          event.preventDefault();
          notePlace(diff, path);
        }}
      >
        {previousPath ? `${previousPath} → ${path}` : path}
      </a>
      <CopyButton text={path} label="Copy path" />
      {note && <span className="muted">{note}</span>}
      <DiffStat additions={additions} deletions={deletions} />
      <button
        className="button icon"
        type="button"
        title="Comment on this file"
        aria-label="Comment on this file"
        onClick={() => {
          setCollapsed(path, false);
          compose(path, null);
        }}
      >
        <CommentIcon />
      </button>
      {children}
    </header>
  );
}

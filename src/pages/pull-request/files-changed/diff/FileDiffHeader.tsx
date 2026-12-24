import { ChevronDownIcon, ChevronRightIcon, CommentIcon } from '@primer/octicons-react';
import type { Diff } from '@/diff/openDiff';
import type { DiffFileSummary } from '@/diff/types';
import { CopyButton } from '../../components/CopyButton';
import { DiffStat } from '../../components/DiffStat';
import { useCodeSearch } from '../codeSearchStore';
import { useFilesView } from '../filesViewStore';
import { FindBar } from '../find/FindBar';

interface FileDiffHeaderProps {
  diff: Diff;
  file: DiffFileSummary;
  collapsed: boolean;
}

/** The bar on top of a file's diff, which stays in view while the file scrolls under it. */
export function FileDiffHeader({ diff, file, collapsed }: FileDiffHeaderProps) {
  const toggleCollapsed = useFilesView(diff, view => view.toggleCollapsed);
  const compose = useFilesView(diff, view => view.compose);
  const finding = useCodeSearch(state => state.findIn === file.index);
  const moved = file.previousPath !== null && file.previousPath !== file.path;
  const collapseLabel = collapsed ? 'Expand file' : 'Collapse file';

  return (
    <header className="file-header">
      <button
        className="button icon"
        type="button"
        aria-expanded={!collapsed}
        aria-label={collapseLabel}
        title={collapseLabel}
        onClick={() => toggleCollapsed(file.index)}
      >
        {collapsed ? <ChevronRightIcon /> : <ChevronDownIcon />}
      </button>
      <a className="file-header-path" href={`#${file.anchor}`}>
        {moved ? `${file.previousPath} → ${file.path}` : file.path}
      </a>
      <CopyButton text={file.path} label="Copy path" />
      <DiffStat additions={file.additions} deletions={file.deletions} />
      <button
        className="button icon"
        type="button"
        title="Comment on this file"
        aria-label="Comment on this file"
        onClick={() => compose(file.index, null)}
      >
        <CommentIcon />
      </button>
      {finding && <FindBar diff={diff} file={file.index} />}
    </header>
  );
}

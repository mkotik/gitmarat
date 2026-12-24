import { useEffect, useRef, useState } from 'react';
import type { Diff } from '@/diff/openDiff';
import type { FileOutline, OutlinedFunction } from '@/diff/questions';
import { useFilesLayout } from '../../filesLayoutStore';
import { useFilesView } from '../../filesViewStore';
import { keepInSight } from '../keepInSight';
import { SidebarPane } from '../SidebarPane';
import { FunctionRow } from './FunctionRow';
import './FunctionsPane.css';

const accessNames = { public: 'public', protected: 'protected', '': 'package-private', private: 'private' };

/** The function a line is in. Of those around it, the innermost. */
function functionAt(functions: OutlinedFunction[], line: number | null): string | null {
  let key: string | null = null;
  let shortest = Infinity;
  if (line === null) return null;
  for (const each of functions) {
    for (const [first, last] of each.stretches) {
      if (first <= line && line <= last && last - first < shortest) {
        key = each.key;
        shortest = last - first;
      }
    }
  }
  return key;
}

interface FunctionsPaneProps {
  diff: Diff;
}

/**
 * The functions of the file being read, as far as the diff shows them, with the one being read
 * marked. In Go and Java the most open come first, under a heading that says how open they are.
 */
export function FunctionsPane({ diff }: FunctionsPaneProps) {
  const open = useFilesLayout(layout => layout.functionsPaneOpen);
  const file = useFilesView(diff, view => view.currentFile);
  const [outline, setOutline] = useState<(FileOutline & { file: number }) | null>(null);
  const list = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let current = true;
    void diff.ask('outline', { file }).then(answer => {
      if (current) setOutline({ ...answer, file });
    });
    return () => {
      current = false;
    };
  }, [diff, file]);

  const functions = outline?.functions ?? [];
  const active = useFilesView(diff, view => functionAt(functions, view.currentLine));

  useEffect(() => {
    const row = list.current!.querySelector('[aria-current]');
    if (row) keepInSight(list.current!, row);
    else list.current!.scrollTop = 0;
  }, [active, outline]);

  const { path } = diff.files[file];
  return (
    <SidebarPane
      title="Functions"
      about={path.slice(path.lastIndexOf('/') + 1)}
      open={open}
      onToggle={() => useFilesLayout.setState({ functionsPaneOpen: !open })}
    >
      <div ref={list} className="functions-list">
        {outline?.package && (
          <p
            className="functions-package"
            title={outline.package.sure ? undefined : 'A guess. The package line of this file is not in the diff.'}
          >
            <span className="label">pkg</span> {outline.package.name}
            {!outline.package.sure && <span className="muted">?</span>}
          </p>
        )}
        {functions.map((each, at) => (
          <div key={each.key} data-access={each.access ?? undefined}>
            {each.access !== null && each.access !== functions[at - 1]?.access && (
              <p className="functions-access">
                {accessNames[each.access]} ({functions.filter(other => other.access === each.access).length})
              </p>
            )}
            <FunctionRow diff={diff} file={outline!.file} shown={each} active={each.key === active} />
          </div>
        ))}
        {outline && functions.length === 0 && <p className="muted">The diff shows no functions in this file.</p>}
      </div>
    </SidebarPane>
  );
}

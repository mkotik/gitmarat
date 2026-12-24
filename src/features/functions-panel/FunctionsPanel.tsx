import { useEffect, useRef, useState } from 'react';
import { keepInSight } from '@/components/keepInSight';
import type { FileOutline, LinePlace, OutlinedFunction } from '@/features/code-index/types';
import { useDiffView } from '@/features/diff-viewer/diffViewStore';
import type { Diff } from '@/features/diff-viewer/openDiff';
import { FunctionRow } from './FunctionRow';
import './FunctionsPanel.css';

const accessNames = { public: 'public', protected: 'protected', '': 'package-private', private: 'private' };

/** The function a line is in. Of those around it, the innermost. */
function functionAt(functions: OutlinedFunction[], place: LinePlace | null): string | null {
  let key: string | null = null;
  let shortest = Infinity;
  if (!place) return null;
  const { side, line } = place;
  for (const each of functions) {
    for (const stretch of each.stretches) {
      const [first, last] = stretch[side] ?? [Infinity, -Infinity];
      if (first <= line && line <= last && last - first < shortest) {
        key = each.key;
        shortest = last - first;
      }
    }
  }
  return key;
}

interface FunctionsPanelProps {
  diff: Diff;
}

/**
 * The functions of the file being read, as far as the diff shows them, with the one being read
 * marked. In Go and Java the most open come first, under a heading that says how open they are.
 */
export function FunctionsPanel({ diff }: FunctionsPanelProps) {
  const path = useDiffView(diff, view => view.currentFile);
  const [outline, setOutline] = useState<FileOutline | null>(null);
  const list = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let current = true;
    void diff.code
      .then(code => code.outline(path))
      .then(answer => {
        if (current) setOutline(answer);
      });
    return () => {
      current = false;
    };
  }, [diff, path]);

  const functions = outline?.functions ?? [];
  const active = useDiffView(diff, view => functionAt(functions, view.currentLine));

  useEffect(() => {
    const row = list.current!.querySelector('[aria-current]');
    if (row) keepInSight(list.current!, row);
    else list.current!.scrollTop = 0;
  }, [active, outline]);

  return (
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
          <FunctionRow diff={diff} shown={each} active={each.key === active} />
        </div>
      ))}
      {outline && functions.length === 0 && <p className="muted">The diff shows no functions in this file.</p>}
    </div>
  );
}

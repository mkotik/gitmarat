import { useEffect } from 'react';
import type { Diff } from '@/diff/openDiff';
import { fileOf } from './code/rows';
import { openFind, openSearch } from './codeSearchStore';
import { useFilesLayout } from './filesLayoutStore';
import { filesViewOf } from './filesViewStore';

/**
 * The keys of the files tab, while it is open: Cmd+F finds in the file being read, Cmd+Shift+F
 * searches all files, and Option+Z wraps long lines or cuts them.
 */
export function useFilesShortcuts(diff: Diff | undefined, open: boolean): void {
  useEffect(() => {
    if (!diff || !open) return;
    function onKeyDown(event: KeyboardEvent): void {
      if (event.code === 'KeyZ' && event.altKey && !event.metaKey && !event.ctrlKey && !event.shiftKey) {
        // By the key's place on the keyboard, because with Option it types a symbol.
        event.preventDefault();
        useFilesLayout.setState(({ wrap }) => ({ wrap: !wrap }));
      } else if ((event.metaKey || event.ctrlKey) && !event.altKey && event.key.toLowerCase() === 'f') {
        event.preventDefault();
        if (event.shiftKey) openSearch();
        else openFind(fileWithSelection() ?? filesViewOf(diff!).getState().currentFile);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [diff, open]);
}

/** The file some code is selected in. That is the one meant, wherever the page is scrolled to. */
function fileWithSelection(): number | null {
  const selection = getSelection();
  const row = selection?.isCollapsed ? null : selection?.anchorNode?.parentElement?.closest('.file-diff .line');
  return row ? fileOf(row) : null;
}

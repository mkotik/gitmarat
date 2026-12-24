import { useEffect } from 'react';
import { openFind, openSearch } from '@/features/code-search/codeSearchStore';
import { diffViewOf } from '@/features/diff-viewer/diffViewStore';
import type { Diff } from '@/features/diff-viewer/openDiff';
import { useFilesLayout } from './filesLayoutStore';

/**
 * The keys of the files tab, while it is open: Cmd+F finds in the file being read, Cmd+Shift+F
 * searches all files, and Option+Z wraps long lines or cuts them.
 */
export function useFilesShortcuts(diff: Diff, open: boolean): void {
  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent): void {
      if (event.code === 'KeyZ' && event.altKey && !event.metaKey && !event.ctrlKey && !event.shiftKey) {
        // By the key's place on the keyboard, because with Option it types a symbol.
        event.preventDefault();
        useFilesLayout.setState(({ wrap }) => ({ wrap: !wrap }));
      } else if ((event.metaKey || event.ctrlKey) && !event.altKey && event.key.toLowerCase() === 'f') {
        event.preventDefault();
        if (event.shiftKey) openSearch();
        else openFind(diffViewOf(diff).getState().currentFile);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [diff, open]);
}

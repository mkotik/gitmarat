import { ChevronDownIcon, ChevronUpIcon, XIcon } from '@primer/octicons-react';
import { useEffect, useRef, useState } from 'react';
import { SearchBox } from '@/components/SearchBox';
import { patternFor } from '@/features/code-index/searchPattern';
import type { Match } from '@/features/code-index/types';
import { diffViewOf } from '@/features/diff-viewer/diffViewStore';
import { showLine } from '@/features/diff-viewer/goTo';
import type { Diff } from '@/features/diff-viewer/openDiff';
import { closeFind, useCodeSearch } from './codeSearchStore';
import './FindBar.css';

interface Found {
  matches: Match[];
  /** Which of them is being looked at. */
  at: number;
}

interface FindBarProps {
  diff: Diff;
  path: string;
}

/** Finds text in one file. Hangs from the file's header, so it is clear which file it looks in. */
export function FindBar({ diff, path }: FindBarProps) {
  const search = useCodeSearch(state => state.find);
  const asked = useCodeSearch(state => state.asked);
  const [found, setFound] = useState<Found | null>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    input.current!.focus({ preventScroll: true });
    input.current!.select();
  }, [asked]);

  useEffect(() => {
    let current = true;
    void diff.code
      .then(code => code.find(path, search))
      .then(matches => {
        if (!current) return;
        // From the line being read, not from the top of the file.
        const from = diffViewOf(diff).getState().currentLine;
        const next = matches.findIndex(({ side, line }) => from && side === from.side && line >= from.line);
        setFound({ matches, at: Math.max(0, next) });
      });
    return () => {
      current = false;
    };
  }, [diff, path, search]);

  useEffect(() => {
    const match = found?.matches[found.at];
    diffViewOf(diff).setState({ marked: found && match ? { path, matches: found.matches, current: [match] } : null });
    if (match) showLine(diff, match, 'nearest');
  }, [diff, path, found]);

  useEffect(() => () => diffViewOf(diff).setState({ marked: null }), [diff]);

  function step(by: 1 | -1): void {
    setFound(before => {
      const count = before?.matches.length ?? 0;
      return before && count > 0 ? { ...before, at: (before.at + by + count) % count } : before;
    });
  }

  useEffect(() => {
    // Cmd+G steps on wherever the cursor is, as in the browser's own find.
    const stepOn = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== 'g') return;
      event.preventDefault();
      step(event.shiftKey ? -1 : 1);
    };
    window.addEventListener('keydown', stepOn);
    return () => window.removeEventListener('keydown', stepOn);
  }, []);

  const status = !search.text
    ? ''
    : !patternFor(search)
      ? 'Not a valid expression'
      : !found
        ? ''
        : found.matches.length === 0
          ? 'No results'
          : `${found.at + 1} of ${found.matches.length.toLocaleString('en-US')}`;

  return (
    <div
      className="find-bar"
      role="search"
      onKeyDown={event => {
        if (event.key === 'Escape') closeFind();
        else if (event.key === 'Enter' && event.target === input.current) step(event.shiftKey ? -1 : 1);
      }}
    >
      <SearchBox
        input={input}
        label="Find in this file"
        search={search}
        onChange={find => useCodeSearch.setState({ find })}
      >
        <span className="find-bar-status" role="status">
          {status}
        </span>
        <button type="button" title="Previous match (Shift+Enter)" aria-label="Previous match" onClick={() => step(-1)}>
          <ChevronUpIcon />
        </button>
        <button type="button" title="Next match (Enter)" aria-label="Next match" onClick={() => step(1)}>
          <ChevronDownIcon />
        </button>
        <button type="button" title="Close (Esc)" aria-label="Close find" onClick={closeFind}>
          <XIcon />
        </button>
      </SearchBox>
    </div>
  );
}

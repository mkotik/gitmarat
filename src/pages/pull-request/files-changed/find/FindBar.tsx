import { ChevronDownIcon, ChevronUpIcon, XIcon } from '@primer/octicons-react';
import { useEffect, useRef, useState } from 'react';
import type { Diff } from '@/diff/openDiff';
import type { FoundInCode } from '@/diff/questions';
import { patternFor } from '@/diff/searchPattern';
import { bringIntoView, drawnRow } from '../code/goTo';
import { clearHighlight, rangesOf, setHighlight } from '../code/highlights';
import { closeFind, useCodeSearch } from '../codeSearchStore';
import { SearchBox } from '../components/SearchBox';
import { filesViewOf } from '../filesViewStore';
import './FindBar.css';

/** Marking tens of thousands of matches is slow, so only those around the current one are. */
const MARKED_EITHER_SIDE = 500;

interface Found {
  matches: FoundInCode[];
  /** Which of them is being looked at. */
  at: number;
}

interface FindBarProps {
  diff: Diff;
  file: number;
}

/** Finds text in one file. Hangs from the file's header, so it is clear which file it looks in. */
export function FindBar({ diff, file }: FindBarProps) {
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
    void diff.ask('find', { file, search }).then(matches => {
      if (!current) return;
      // From the line being read, not from the top of the file.
      const from = filesViewOf(diff).getState().currentLine ?? 0;
      setFound({
        matches,
        at: Math.max(
          0,
          matches.findIndex(match => match.line >= from),
        ),
      });
    });
    return () => {
      current = false;
    };
  }, [diff, file, search]);

  useEffect(() => {
    if (!found || found.matches.length === 0) {
      clearHighlight('code-match');
      clearHighlight('code-found');
      return;
    }
    let current = true;
    const { matches, at } = found;
    void drawnRow(diff, file, matches[at].line).then(row => {
      if (!current || !row) return;
      setHighlight(
        'code-match',
        rangesOf(matches.slice(Math.max(0, at - MARKED_EITHER_SIDE), at + MARKED_EITHER_SIDE)),
      );
      setHighlight('code-found', rangesOf([matches[at]]));
      void bringIntoView(row, 'nearest');
    });
    return () => {
      current = false;
    };
  }, [diff, file, found]);

  useEffect(
    () => () => {
      clearHighlight('code-match');
      clearHighlight('code-found');
    },
    [],
  );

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

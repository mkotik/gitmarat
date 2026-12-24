import { ChevronDownIcon, XIcon } from '@primer/octicons-react';
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { PlusMinusSign } from '@/components/PlusMinusSign';
import { SearchBox } from '@/components/SearchBox';
import { patternFor } from '@/features/code-index/searchPattern';
import type { SearchHit, SearchResults } from '@/features/code-index/types';
import { diffViewOf } from '@/features/diff-viewer/diffViewStore';
import { goToLine } from '@/features/diff-viewer/goTo';
import type { Diff } from '@/features/diff-viewer/openDiff';
import { closeSearch, useCodeSearch } from './codeSearchStore';
import { MarkedText } from './MarkedText';
import './SearchPane.css';

/** The search waits this long for the typing to pause. */
const TYPING_PAUSE = 120;

interface SearchPaneProps {
  diff: Diff;
}

/** Search across the lines of every file, in the file tree's place. A result goes to its line. */
export function SearchPane({ diff }: SearchPaneProps) {
  const search = useCodeSearch(state => state.search);
  const asked = useCodeSearch(state => state.asked);
  const [results, setResults] = useState<SearchResults | null>(null);
  /** The result that was gone to last. */
  const [visited, setVisited] = useState<SearchHit | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const root = useRef<HTMLElement>(null);

  useEffect(() => {
    input.current!.focus({ preventScroll: true });
    input.current!.select();
  }, [asked]);

  useEffect(() => {
    let current = true;
    const timer = setTimeout(() => {
      void diff.code
        .then(code => code.search(search))
        .then(found => {
          if (!current) return;
          setResults(found);
          setVisited(null);
        });
    }, TYPING_PAUSE);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [diff, search]);

  useEffect(() => () => diffViewOf(diff).setState({ marked: null }), [diff]);

  function visit(hit: SearchHit): void {
    setVisited(hit);
    diffViewOf(diff).setState({ marked: { path: hit.code.path, matches: [], current: hit.matches } });
    goToLine(diff, hit.code);
  }

  /** Enter goes to the first result, and the arrows walk through them all. */
  function onKeyDown(event: KeyboardEvent): void {
    if (event.key === 'Escape') closeSearch();
    else if (event.key === 'Enter' && event.target === input.current)
      root.current!.querySelector<HTMLElement>('.search-hit')?.click();
    else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const stops = [
        input.current!,
        ...root.current!.querySelectorAll<HTMLElement>('summary, details[open] > .search-hit'),
      ];
      stops[stops.indexOf(document.activeElement as HTMLElement) + (event.key === 'ArrowDown' ? 1 : -1)]?.focus();
    }
  }

  return (
    <section ref={root} className="search-pane" aria-label="Search all files" onKeyDown={onKeyDown}>
      <header>
        <strong>Search all files</strong>
        <button
          className="button icon"
          type="button"
          title="Close search (Esc)"
          aria-label="Close search"
          onClick={closeSearch}
        >
          <XIcon />
        </button>
      </header>
      <SearchBox
        input={input}
        label="Search the changes"
        search={search}
        onChange={changed => useCodeSearch.setState({ search: changed })}
      />
      <p className="muted" role="status">
        {!search.text
          ? ''
          : !patternFor(search)
            ? 'This is not a valid regular expression.'
            : results && describeResults(results)}
      </p>
      <div className="search-results">
        {search.text &&
          results?.files.map(({ path, matchCount, hits }) => {
            const name = path.lastIndexOf('/') + 1;
            return (
              <details key={path} open>
                <summary title={path}>
                  <ChevronDownIcon />
                  <span>
                    {path.slice(name)} <small>{path.slice(0, Math.max(0, name - 1))}</small>
                  </span>
                  <span className="counter">{matchCount}</span>
                </summary>
                {hits.map(hit => (
                  <button
                    key={`${hit.code.side}${hit.code.line}`}
                    className="search-hit"
                    type="button"
                    title={`${path}:${hit.code.line}`}
                    aria-current={hit === visited || undefined}
                    onClick={() => visit(hit)}
                  >
                    <PlusMinusSign kind={hit.kind} />
                    <MarkedText text={hit.code.text} marks={hit.code.marks!} />
                  </button>
                ))}
              </details>
            );
          })}
      </div>
    </section>
  );
}

function describeResults({ files, matchCount, cut }: SearchResults): string {
  if (cut) return 'Showing the first 1,000 lines. Narrow the search to see the rest.';
  if (matchCount === 0) return 'No results in the changes.';
  const results = `${matchCount.toLocaleString('en-US')} ${matchCount === 1 ? 'result' : 'results'}`;
  return `${results} in ${files.length} ${files.length === 1 ? 'file' : 'files'}`;
}

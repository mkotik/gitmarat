import { ChevronDownIcon, XIcon } from '@primer/octicons-react';
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import type { Diff } from '@/diff/openDiff';
import type { SearchHit, SearchResults } from '@/diff/questions';
import { patternFor } from '@/diff/searchPattern';
import { goToLine } from '../../code/goTo';
import { rangesOf, setHighlight } from '../../code/highlights';
import { closeSearch, useCodeSearch } from '../../codeSearchStore';
import { PlusMinusSign } from '../../components/PlusMinusSign';
import { SearchBox } from '../../components/SearchBox';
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
  /** The line of the result that was gone to last. */
  const [visited, setVisited] = useState<number | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const root = useRef<HTMLElement>(null);

  useEffect(() => {
    input.current!.focus({ preventScroll: true });
    input.current!.select();
  }, [asked]);

  useEffect(() => {
    let current = true;
    const timer = setTimeout(() => {
      void diff.ask('search', { search }).then(found => {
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

  async function visit(file: number, hit: SearchHit): Promise<void> {
    setVisited(hit.found[0].line);
    await goToLine(diff, file, hit.found[0].line);
    setHighlight('code-found', rangesOf(hit.found));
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
          results?.files.map(({ file, matches, hits }) => {
            const { path } = diff.files[file];
            const name = path.lastIndexOf('/') + 1;
            return (
              <details key={file} open>
                <summary title={path}>
                  <ChevronDownIcon />
                  <span>
                    {path.slice(name)} <small>{path.slice(0, Math.max(0, name - 1))}</small>
                  </span>
                  <span className="counter">{matches}</span>
                </summary>
                {hits.map(hit => (
                  <button
                    key={hit.found[0].line}
                    className="search-hit"
                    type="button"
                    title={`${path}:${hit.number}`}
                    aria-current={hit.found[0].line === visited || undefined}
                    onClick={() => void visit(file, hit)}
                  >
                    <PlusMinusSign kind={hit.kind} />
                    <code dangerouslySetInnerHTML={{ __html: hit.html }} />
                  </button>
                ))}
              </details>
            );
          })}
      </div>
    </section>
  );
}

function describeResults({ files, matches, cut }: SearchResults): string {
  if (cut) return 'Showing the first 1,000 lines. Narrow the search to see the rest.';
  if (matches === 0) return 'No results in the changes.';
  const results = `${matches.toLocaleString('en-US')} ${matches === 1 ? 'result' : 'results'}`;
  return `${results} in ${files.length} ${files.length === 1 ? 'file' : 'files'}`;
}

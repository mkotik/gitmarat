import type { ReactNode, RefObject } from 'react';
import type { Search } from '@/features/code-index/searchPattern';
import './SearchBox.css';

const switches = [
  { name: 'matchCase', label: 'Match case', face: 'Aa' },
  { name: 'wholeWord', label: 'Match whole word', face: 'ab' },
  { name: 'regex', label: 'Use a regular expression', face: '.*' },
] as const;

interface SearchBoxProps {
  /** The box to type in, for whoever moves the cursor there. */
  input: RefObject<HTMLInputElement | null>;
  /** What the box is for. Shown in it while it is empty. */
  label: string;
  search: Search;
  onChange: (search: Search) => void;
  /** What follows the three switches. */
  children?: ReactNode;
}

/** A box to type a search in, with its three switches: match case, whole word, regular expression. */
export function SearchBox({ input, label, search, onChange, children }: SearchBoxProps) {
  return (
    <div className="search-box">
      <input
        ref={input}
        type="text"
        value={search.text}
        placeholder={label}
        aria-label={label}
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
        onChange={event => onChange({ ...search, text: event.target.value })}
      />
      {switches.map(({ name, label, face }) => (
        <button
          key={name}
          type="button"
          data-switch={name}
          title={label}
          aria-label={label}
          aria-pressed={search[name]}
          onClick={() => onChange({ ...search, [name]: !search[name] })}
        >
          {face}
        </button>
      ))}
      {children}
    </div>
  );
}

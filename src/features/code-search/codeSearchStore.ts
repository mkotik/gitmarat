import { create } from 'zustand';
import type { Search } from '@/features/code-index/searchPattern';

const nothing: Search = { text: '', matchCase: false, wholeWord: false, regex: false };

/** The two ways to look for text: the find bar of one file, and the search across all files. */
interface CodeSearch {
  /** The path of the file the find bar is open in. */
  findIn: string | null;
  find: Search;
  /** Whether the search has taken the place of the file tree. */
  searchOpen: boolean;
  search: Search;
  /** Goes up each time one of them is asked for, open or not: its box takes the cursor again. */
  asked: number;
}

export const useCodeSearch = create<CodeSearch>(() => ({
  findIn: null,
  find: nothing,
  searchOpen: false,
  search: nothing,
  asked: 0,
}));

/** Like an editor, a search starts from the selected text when that is part of one line. */
function startingFrom(search: Search): Search {
  const selected = document.activeElement?.matches('input, textarea') ? '' : (getSelection()?.toString() ?? '');
  return selected.trim() && selected.length <= 200 && !selected.includes('\n')
    ? { ...search, text: selected, regex: false }
    : search;
}

export function openFind(path: string): void {
  useCodeSearch.setState(({ find, asked }) => ({ findIn: path, find: startingFrom(find), asked: asked + 1 }));
}

export function closeFind(): void {
  useCodeSearch.setState({ findIn: null });
}

export function openSearch(): void {
  useCodeSearch.setState(({ search, asked }) => ({
    searchOpen: true,
    search: startingFrom(search),
    asked: asked + 1,
  }));
}

export function closeSearch(): void {
  useCodeSearch.setState({ searchOpen: false });
}

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { NameCard, WordPlace } from '@/features/code-index/types';
import type { Diff } from '@/features/diff-viewer/openDiff';

/** Where a card goes: over this box of the window, or beside it. */
export interface CardPlace {
  box: Pick<DOMRect, 'top' | 'bottom' | 'left' | 'right'>;
  beside: boolean;
}

export interface ShownCard extends CardPlace {
  word: WordPlace;
  card: NameCard;
  /** Whether to quote the declaration. When the pointer is on it there is no need. */
  quoted: boolean;
}

/** The card that says what a name is: its declaration, the comment above it, and what uses it. */
export const useHoverCard = create<{ shown: ShownCard | null }>(() => ({ shown: null }));

/** Whether the card lists uses in test files. Kept across visits. */
export const useTestsShown = create(persist(() => ({ testsShown: true }), { name: 'gitmarat:tests-shown' }));

const REST = 400;
// Once a card is up, moving on to the next name should not take as long.
const NEXT = 200;

let timer: ReturnType<typeof setTimeout> | undefined;
/** Counts what was asked for, so that an answer that comes too late is dropped. */
let latest = 0;

/** Leaves the card as it is, whatever was about to happen to it. */
export function keepCard(): void {
  clearTimeout(timer);
  latest++;
}

export function hideCard(): void {
  keepCard();
  if (useHoverCard.getState().shown) useHoverCard.setState({ shown: null });
}

export function hideCardSoon(): void {
  keepCard();
  if (useHoverCard.getState().shown) timer = setTimeout(hideCard, NEXT);
}

/** Shows what there is to say about a word. Answers false when that is nothing. */
export async function showCard(diff: Diff, word: WordPlace, place: CardPlace): Promise<boolean> {
  keepCard();
  const asked = latest;
  const card = await (await diff.code).card(word);
  if (asked !== latest) return true;
  const quoted = place.beside || !card?.definition.here;
  // On its own line a name has nothing to add but where it is used.
  if (!card || (!quoted && card.useCount === 0 && !card.type)) {
    hideCard();
    return false;
  }
  useHoverCard.setState({ shown: { ...place, word, card, quoted } });
  return true;
}

/** The same, once the pointer has rested there for a moment. */
export function showCardSoon(diff: Diff, word: WordPlace, place: () => CardPlace): void {
  const shown = useHoverCard.getState().shown;
  keepCard();
  if (shown && isSameWord(shown.word, word)) return;
  timer = setTimeout(() => void showCard(diff, word, place()), shown ? NEXT : REST);
}

export function isSameWord(one: WordPlace, two: WordPlace): boolean {
  return one.path === two.path && one.side === two.side && one.line === two.line && one.column === two.column;
}

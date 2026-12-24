import { create } from 'zustand';
import type { Diff } from '@/diff/openDiff';
import type { CodeCard, WordAt } from '@/diff/questions';

/** Where a card goes: over this box of the window, or beside it. */
export interface CardPlace {
  box: Pick<DOMRect, 'top' | 'bottom' | 'left' | 'right'>;
  beside: boolean;
}

export interface ShownCard extends CardPlace {
  word: WordAt;
  card: CodeCard;
  /** Whether to quote the declaration. When the pointer is on it there is no need. */
  quoted: boolean;
}

/** The card that says what a name is: its declaration, the comment above it, and what uses it. */
export const useHoverCard = create<{ shown: ShownCard | null }>(() => ({ shown: null }));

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
export async function showCard(diff: Diff, word: WordAt, place: CardPlace): Promise<boolean> {
  keepCard();
  const asked = latest;
  const card = await diff.ask('card', word);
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
export function showCardSoon(diff: Diff, word: WordAt, place: () => CardPlace): void {
  const shown = useHoverCard.getState().shown;
  keepCard();
  if (shown && shown.word.line === word.line && shown.word.column === word.column) return;
  timer = setTimeout(() => void showCard(diff, word, place()), shown ? NEXT : REST);
}

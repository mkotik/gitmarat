import { useEffect, type RefObject } from 'react';
import { showToast } from '@/components/toast/toastStore';
import { diffViewOf } from '@/features/diff-viewer/diffViewStore';
import { goToFile, goToLine } from '@/features/diff-viewer/goTo';
import type { Diff } from '@/features/diff-viewer/openDiff';
import type { PullRequestRef } from '@/github/types';
import { hideCard, hideCardSoon, isSameWord, keepCard, showCard, showCardSoon } from './hoverCardStore';
import { wordAtPoint, type PointedWord } from './wordAtPoint';

/**
 * What the pointer does over code, in the diffs and wherever a line is quoted: a pointer at rest
 * brings up the card for the name under it, and Cmd (or Ctrl) turns the name into a link to where
 * it is defined. One set of listeners on `root` serves every line.
 */
export function useCodePointer(diff: Diff, root: RefObject<HTMLElement | null>, pullRequestRef: PullRequestRef): void {
  useEffect(() => {
    const element = root.current;
    if (!element) return;
    let pointer: MouseEvent | null = null;
    /** The name under the pointer. An event says what it was on only while it is being handled. */
    let pointed: PointedWord | null = null;
    /** The name that is a link now, or is about to be. */
    let linked: PointedWord | null = null;

    /** The file that an element of the diff library draws. */
    function pathOf(host: Element): string | undefined {
      const items = diffViewOf(diff).getState().viewer?.getInstance()?.getRenderedItems();
      return items?.find(item => item.element === host)?.id;
    }

    function unlink(): void {
      if (!linked) return;
      linked = null;
      CSS.highlights.delete('code-link');
      document.documentElement.classList.remove('linking');
    }

    async function link(pointed: PointedWord | null): Promise<void> {
      if (linked && pointed && isSameWord(linked.word, pointed.word)) return;
      unlink();
      if (!pointed) return;
      linked = pointed;
      const definition = await (await diff.code).definition(pointed.word);
      if (linked !== pointed || !definition || definition.here) return;
      CSS.highlights.set('code-link', new Highlight(pointed.range));
      document.documentElement.classList.add('linking');
    }

    function moved(event: MouseEvent): void {
      // The same event comes when the page moves under a pointer at rest.
      if (pointer && pointer.clientX === event.clientX && pointer.clientY === event.clientY) return;
      pointer = event;
      const target = event.target as Element;
      pointed = wordAtPoint(event, pathOf);
      const word = pointed;
      if (event.metaKey || event.ctrlKey) void link(pointed);
      else unlink();
      // The card stays while the pointer is in it, and stays away while a selection is dragged.
      if (target.closest('.hover-card')) keepCard();
      // A row of the functions pane brings up its own card.
      else if (target.closest('.function-row')) return;
      else if (word && !event.buttons)
        showCardSoon(diff, word.word, () => ({ box: word.range.getBoundingClientRect(), beside: false }));
      else hideCardSoon();
    }

    function left(): void {
      pointer = null;
      pointed = null;
      unlink();
      hideCardSoon();
    }

    async function follow({ word, range }: PointedWord): Promise<void> {
      const definition = await (await diff.code).definition(word);
      if (definition?.here) {
        // A declaration has nowhere to go but to what uses it.
        const place = { box: range.getBoundingClientRect(), beside: false };
        if (!(await showCard(diff, word, place)))
          showToast({ text: `${word.name} is defined here, and nothing in this pull request uses it.` });
      } else if (definition) {
        hideCard();
        if (definition.word) goToLine(diff, definition.word);
        else goToFile(diff, definition.path);
      } else {
        const query = new URLSearchParams({ type: 'code', q: word.name });
        showToast({
          text: `${word.name} is not defined in the lines of this pull request.`,
          link: {
            label: 'Search the repository',
            href: `https://github.com/${pullRequestRef.owner}/${pullRequestRef.repo}/search?${query}`,
          },
        });
      }
    }

    function clicked(event: MouseEvent): void {
      if (!event.metaKey && !event.ctrlKey) return;
      const pointed = wordAtPoint(event, pathOf);
      if (!pointed) return;
      // Before the click reaches what the code is quoted in, which would go somewhere of its own.
      event.preventDefault();
      event.stopPropagation();
      unlink();
      void follow(pointed);
    }

    function keyDown(event: KeyboardEvent): void {
      if (event.key === 'Escape') hideCard();
      else if ((event.key === 'Meta' || event.key === 'Control') && pointer) void link(pointed);
    }
    function keyUp(event: KeyboardEvent): void {
      if (event.key === 'Meta' || event.key === 'Control') unlink();
    }
    function pressed(event: PointerEvent): void {
      if (!(event.target as Element).closest('.hover-card')) hideCard();
    }
    function putAwayOnScroll(event: Event): void {
      if (!(event.target instanceof Element && event.target.closest('.hover-card, .files-sidebar'))) putAway();
    }
    function putAway(): void {
      unlink();
      hideCard();
    }

    const listening = new AbortController();
    const { signal } = listening;
    element.addEventListener('mousemove', moved, { signal });
    element.addEventListener('mouseleave', left, { signal });
    element.addEventListener('click', clicked, { signal, capture: true });
    window.addEventListener('keydown', keyDown, { signal });
    window.addEventListener('keyup', keyUp, { signal });
    window.addEventListener('pointerdown', pressed, { signal });
    window.addEventListener('blur', putAway, { signal });
    // Caught on the way down: the diff scrolls in a box of its own, and its scroll does not bubble.
    window.addEventListener('scroll', putAwayOnScroll, { signal, passive: true, capture: true });
    return () => {
      listening.abort();
      putAway();
    };
  }, [diff, root, pullRequestRef]);
}

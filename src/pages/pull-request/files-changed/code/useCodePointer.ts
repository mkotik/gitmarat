import { useEffect, type RefObject } from 'react';
import type { Diff } from '@/diff/openDiff';
import type { Definition } from '@/diff/questions';
import type { PullRequestRef } from '@/github/types';
import { showToast } from '@/shared/toastStore';
import { goToFile, goToLine } from './goTo';
import { clearHighlight, setHighlight } from './highlights';
import { hideCard, hideCardSoon, keepCard, showCard, showCardSoon } from './hoverCardStore';
import { wordAtPoint, type PointedWord } from './wordAtPoint';

/**
 * What the pointer does over code, in the diffs and wherever a line is quoted: a pointer at rest
 * brings up the card for the name under it, and Cmd (or Ctrl) turns the name into a link to where
 * it is defined. One set of listeners on `root` serves every line.
 */
export function useCodePointer(
  diff: Diff | undefined,
  root: RefObject<HTMLElement | null>,
  pullRequestRef: PullRequestRef,
): void {
  useEffect(() => {
    const element = root.current;
    if (!diff || !element) return;
    let pointer: MouseEvent | null = null;
    /** The name that is a link now, as its place in the diff. */
    let linked = '';

    function unlink(): void {
      if (!linked) return;
      linked = '';
      clearHighlight('code-link');
      document.documentElement.classList.remove('linking');
    }

    async function link(pointed: PointedWord | null): Promise<void> {
      const place = pointed ? `${pointed.word.line}:${pointed.word.column}` : '';
      if (place === linked) return;
      unlink();
      if (!pointed) return;
      linked = place;
      const definition = await diff!.ask('definition', pointed.word);
      if (linked !== place || !definition || definition.here) return;
      setHighlight('code-link', [pointed.range]);
      document.documentElement.classList.add('linking');
    }

    function moved(event: MouseEvent): void {
      // The same event comes when the page moves under a pointer at rest.
      if (pointer && pointer.clientX === event.clientX && pointer.clientY === event.clientY) return;
      pointer = event;
      const target = event.target as Element;
      const pointed = target.closest('.line, code.quoted') ? wordAtPoint(event.clientX, event.clientY) : null;
      if (event.metaKey || event.ctrlKey) void link(pointed);
      else unlink();
      // The card stays while the pointer is in it, and stays away while a selection is dragged.
      if (target.closest('.hover-card')) keepCard();
      // A row of the functions pane brings up its own card.
      else if (target.closest('.function-row')) return;
      else if (pointed && !event.buttons)
        showCardSoon(diff!, pointed.word, () => ({ box: pointed.range.getBoundingClientRect(), beside: false }));
      else hideCardSoon();
    }

    function left(): void {
      pointer = null;
      unlink();
      hideCardSoon();
    }

    async function follow({ word, range }: PointedWord): Promise<void> {
      const definition: Definition | null = await diff!.ask('definition', word);
      if (definition?.here) {
        // A declaration has nowhere to go but to what uses it.
        const place = { box: range.getBoundingClientRect(), beside: false };
        if (!(await showCard(diff!, word, place)))
          showToast({ text: `${word.name} is defined here, and nothing in this pull request uses it.` });
      } else if (definition) {
        hideCard();
        if (definition.line) await goToLine(diff!, definition.file, definition.line.line);
        else goToFile(diff!, definition.file);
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
      const pointed = wordAtPoint(event.clientX, event.clientY);
      if (!pointed) return;
      // Before the click reaches what the code is quoted in, which would go somewhere of its own.
      event.preventDefault();
      event.stopPropagation();
      unlink();
      void follow(pointed);
    }

    function keyDown(event: KeyboardEvent): void {
      if (event.key === 'Escape') hideCard();
      else if ((event.key === 'Meta' || event.key === 'Control') && pointer)
        void link(wordAtPoint(pointer.clientX, pointer.clientY));
    }
    function keyUp(event: KeyboardEvent): void {
      if (event.key === 'Meta' || event.key === 'Control') unlink();
    }
    function pressed(event: PointerEvent): void {
      if (!(event.target as Element).closest('.hover-card')) hideCard();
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
    window.addEventListener('scroll', putAway, { signal, passive: true });
    return () => {
      listening.abort();
      putAway();
    };
  }, [diff, root, pullRequestRef]);
}

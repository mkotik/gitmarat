import { useLayoutEffect, useRef, useState, type RefObject } from 'react';

/**
 * Puts an element after each of the named lines of a file (`R12`, `L7`), for comments to be drawn
 * in. Answers with the elements by name. A line the diff does not show has none. A slot stays the
 * same element for as long as its line is asked for, so what is typed in it is left alone.
 */
export function useLineSlots(
  rows: RefObject<HTMLElement | null>,
  drawn: boolean,
  digits: number,
  names: string[],
): ReadonlyMap<string, HTMLElement> {
  const [slots, setSlots] = useState<ReadonlyMap<string, HTMLElement>>(() => new Map());
  const placed = useRef(slots);
  // A string, so that a new list with the same names in it changes nothing.
  const wanted = names.join(' ');

  useLayoutEffect(() => {
    if (!drawn) return;
    const next = new Map<string, HTMLElement>();
    for (const name of wanted.split(' ')) {
      if (!name) continue;
      const known = placed.current.get(name);
      if (known?.isConnected) {
        next.set(name, known);
        continue;
      }
      const number = name.slice(1).padStart(digits);
      const attribute = name.startsWith('L') ? 'data-old' : 'data-new';
      const row = rows.current!.querySelector(`.line[${attribute}="${number}"]`);
      if (!row) continue;
      const slot = document.createElement('div');
      slot.className = 'line-slot';
      row.after(slot);
      next.set(name, slot);
    }
    for (const [name, slot] of placed.current) if (!next.has(name)) slot.remove();
    placed.current = next;
    setSlots(next);
  }, [rows, drawn, digits, wanted]);

  return slots;
}

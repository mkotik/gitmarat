/** How far outside the viewport still counts as near, so a file is drawn before it scrolls in. */
const REACH = '1200px 0px';

const callbacks = new Map<Element, () => void>();
let observer: IntersectionObserver | undefined;

/**
 * Calls back when the element comes within reach of the viewport, and at once if it is there
 * already. One observer serves every element. Returns how to stop.
 */
export function whenNearViewport(element: Element, callback: () => void): () => void {
  observer ??= new IntersectionObserver(
    entries => {
      for (const entry of entries) if (entry.isIntersecting) callbacks.get(entry.target)?.();
    },
    { rootMargin: REACH },
  );
  callbacks.set(element, callback);
  observer.observe(element);
  return () => {
    callbacks.delete(element);
    observer!.unobserve(element);
  };
}

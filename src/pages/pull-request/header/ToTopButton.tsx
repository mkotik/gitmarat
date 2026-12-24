import { ArrowUpIcon } from '@primer/octicons-react';
import { useEffect, useState } from 'react';

/** Back to the top of the page. There once the page has been scrolled. */
export function ToTopButton() {
  const [atTop, setAtTop] = useState(true);
  useEffect(() => {
    const update = () => setAtTop(window.scrollY < 200);
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, []);
  return (
    <button
      className="button to-top"
      type="button"
      title="Back to the top of the page"
      disabled={atTop}
      // At once: a smooth scroll is slow over tens of thousands of lines.
      onClick={() => window.scrollTo(0, 0)}
    >
      <ArrowUpIcon />
      Top
    </button>
  );
}

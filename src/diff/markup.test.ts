import { expect, test } from 'bun:test';
import { isLiteralAt, sliceMarkup } from './markup';

const markup = 'a <span class="hljs-keyword">func</span> <span class="hljs-string">&quot;x &lt; y&quot;</span>';

test('a slice stands on its own, and an entity counts as one character', () => {
  expect(sliceMarkup(markup, 4, 6)).toBe('<span class="hljs-keyword">nc</span>');
  expect(sliceMarkup(markup, 8, 11)).toBe('<span class="hljs-string">x </span>'.replace('x ', 'x &lt;'));
  expect(sliceMarkup(markup, 0, 100)).toBe(markup);
  expect(sliceMarkup(markup, 3, 3)).toBe('');
});

test('knows what is inside a string', () => {
  expect(isLiteralAt(markup, 8)).toBe(true);
  expect(isLiteralAt(markup, 3)).toBe(false);
});

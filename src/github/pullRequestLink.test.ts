import { expect, test } from 'bun:test';
import { pullRequestPathFrom } from './pullRequestLink';

test('a GitHub link keeps its path, its tab and its fragment', () => {
  expect(pullRequestPathFrom('https://github.com/ollama/ollama/pull/20855')).toBe('/ollama/ollama/pull/20855');
  expect(pullRequestPathFrom(' https://github.com/ollama/ollama/pull/20855/commits ')).toBe(
    '/ollama/ollama/pull/20855/commits',
  );
  expect(pullRequestPathFrom('https://github.com/vercel/next.js/pull/1/files#diff-abcR12')).toBe(
    '/vercel/next.js/pull/1/files#diff-abcR12',
  );
});

test("GitHub's newer name for the files tab opens the files tab", () => {
  expect(pullRequestPathFrom('https://github.com/ollama/ollama/pull/20855/changes')).toBe(
    '/ollama/ollama/pull/20855/files',
  );
});

test('a link without its scheme, a bare path and the shorthand all work', () => {
  expect(pullRequestPathFrom('github.com/ollama/ollama/pull/20855')).toBe('/ollama/ollama/pull/20855');
  expect(pullRequestPathFrom('/ollama/ollama/pull/20855/files')).toBe('/ollama/ollama/pull/20855/files');
  expect(pullRequestPathFrom('ollama/ollama#20855')).toBe('/ollama/ollama/pull/20855');
});

test('anything that is not a pull request is refused', () => {
  expect(pullRequestPathFrom('')).toBeNull();
  expect(pullRequestPathFrom('https://github.com/ollama/ollama')).toBeNull();
  expect(pullRequestPathFrom('https://github.com/ollama/ollama/issues/5')).toBeNull();
  expect(pullRequestPathFrom('https://github.com/ollama/ollama/pull/abc')).toBeNull();
  expect(pullRequestPathFrom('https://github.com/ollama/ollama/pull/5/checks')).toBeNull();
});

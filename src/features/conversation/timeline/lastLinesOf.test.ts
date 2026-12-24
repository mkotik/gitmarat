import { expect, test } from 'bun:test';
import { lastLinesOf } from './lastLinesOf';

test('the header counts what is left of the hunk', () => {
  const hunk = ['@@ -10,5 +20,6 @@ func main() {', ' a', '-b', '+c', '+d', ' e', '-f'].join('\n');
  expect(lastLinesOf(hunk, 3)).toBe(['@@ -12,2 +22,2 @@', '+d', ' e', '-f'].join('\n'));
  expect(lastLinesOf(hunk, 10)).toBe(['@@ -10,4 +20,4 @@', ' a', '-b', '+c', '+d', ' e', '-f'].join('\n'));
});

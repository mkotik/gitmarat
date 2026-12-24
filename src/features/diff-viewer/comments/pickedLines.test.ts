import { parsePatchFiles } from '@pierre/diffs';
import { expect, test } from 'bun:test';
import { newCodeOf, pickedLines } from './pickedLines';

const [file] = parsePatchFiles(
  [
    'diff --git a/a.ts b/a.ts',
    '--- a/a.ts',
    '+++ b/a.ts',
    '@@ -1,2 +1,2 @@',
    ' one',
    '-two',
    '+TWO',
    '@@ -20,2 +20,3 @@',
    ' twenty',
    '+new',
    ' last',
    '',
  ].join('\n'),
)[0].files;

test('one line has no start, and a drag upwards reads the same as one downwards', () => {
  expect(pickedLines(file, { start: 21, side: 'additions', end: 21, endSide: 'additions' })).toEqual({
    side: 'RIGHT',
    line: 21,
  });
  const lines = { side: 'RIGHT', line: 22, start_side: 'RIGHT', start_line: 20 } as const;
  expect(pickedLines(file, { start: 20, side: 'additions', end: 22, endSide: 'additions' })).toEqual(lines);
  expect(pickedLines(file, { start: 22, side: 'additions', end: 20, endSide: 'additions' })).toEqual(lines);
});

test('a drag across a gap starts where the last hunk does, and one across sides keeps both', () => {
  expect(pickedLines(file, { start: 1, side: 'additions', end: 21, endSide: 'additions' })).toMatchObject({
    start_line: 20,
    line: 21,
  });
  expect(pickedLines(file, { start: 2, side: 'additions', end: 2, endSide: 'deletions' })).toEqual({
    side: 'RIGHT',
    line: 2,
    start_side: 'LEFT',
    start_line: 2,
  });
});

test('a suggestion starts from the lines as the new file has them', () => {
  expect(newCodeOf(file, { side: 'RIGHT', line: 22, start_line: 20 })).toBe('twenty\nnew\nlast');
  expect(newCodeOf(file, { side: 'RIGHT', line: 2 })).toBe('TWO');
});

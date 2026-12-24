import { expect, test } from 'bun:test';
import { parseDiff } from '../parseDiff';
import type { Search } from '../searchPattern';
import { DiffCode } from './DiffCode';

/** The code of a diff that adds these files. */
function added(files: Record<string, string[]>): DiffCode {
  const text = Object.entries(files).flatMap(([path, lines]) => [
    `diff --git a/${path} b/${path}`,
    'new file mode 100644',
    `@@ -0,0 +1,${lines.length} @@`,
    ...lines.map(line => `+${line}`),
  ]);
  return new DiffCode(parseDiff(text.join('\n')));
}

const plain: Search = { text: '', matchCase: false, wholeWord: false, regex: false };

test('a Go call leads to the function in another file, and its card lists the uses', () => {
  const code = added({
    'shop/stock.go': [
      'package shop',
      '',
      '// Take removes one.',
      'func Take(name string) error {',
      '\treturn nil',
      '}',
    ],
    'shop/order.go': ['package shop', 'func Order() {', '\t// Take is not a use here', '\tTake("Take")', '}'],
  });
  const word = { line: 9, column: 1, name: 'Take' };
  expect(code.answer('definition', word)).toEqual({
    file: 0,
    line: { line: 3, number: 4, column: 5, name: 'Take' },
    here: false,
  });
  const card = code.answer('card', word)!;
  expect(card.comment).toBe('Take removes one.');
  // Neither the comment nor the string counts.
  expect(card.useCount).toBe(1);
  expect(card.uses[0].uses[0]).toMatchObject({ number: 4, within: 'Order' });
});

test('names and import paths of TypeScript lead to the other file', () => {
  const code = added({
    'src/price.ts': ['export function price(count: number): number {', '  return count * 2;', '}'],
    'src/card.ts': ["import { price } from './price';", 'export const total = price(3);'],
  });
  expect(code.answer('definition', { line: 4, column: 21, name: 'price' })?.line?.line).toBe(0);
  expect(code.answer('definition', { line: 3, column: 0, name: './price', module: true })).toEqual({
    file: 0,
    line: null,
    here: false,
  });
  expect(code.answer('outline', { file: 0 }).functions.map(each => each.name)).toEqual(['price']);
});

test('a name the diff does not declare has no definition', () => {
  const code = added({ 'a.go': ['package a', 'func Run() { fmt.Println() }'] });
  expect(code.answer('definition', { line: 1, column: 17, name: 'Println' })).toBeNull();
});

test('a function named only on a hunk header is in the outline, with what changed in it', () => {
  const code = new DiffCode(
    parseDiff(
      [
        'diff --git a/a.go b/a.go',
        '@@ -10,4 +10,5 @@ func (s *Server) Run(port int) error {',
        ' \tone()',
        '-\ttwo()',
        '+\tthree()',
        '+\tfour()',
        ' }',
        ' ',
      ].join('\n'),
    ),
  );
  expect(code.answer('outline', { file: 0 }).functions).toMatchObject([
    { name: 'Run', owner: 'Server', declared: null, additions: 2, deletions: 1, stretches: [[0, 4]] },
  ]);
});

test('Python functions are listed and its classes are not', () => {
  const code = added({ 'a.py': ['class Shop:', '    def open(self):', '        pass', 'def main():', '    pass'] });
  expect(code.answer('outline', { file: 0 }).functions.map(each => each.name)).toEqual(['open', 'main']);
});

test('search marks what it finds, escapes the rest, and takes a broken expression as nothing found', () => {
  const code = added({ 'a.ts': ['  if (a < b && a) run();'] });
  const { files, matches } = code.answer('search', { search: { ...plain, text: 'a', wholeWord: true } });
  expect(matches).toBe(2);
  expect(files[0].hits[0].html).toBe('if (<mark>a</mark> &lt; b &amp;&amp; <mark>a</mark>) run();');
  expect(code.answer('search', { search: { ...plain, text: '(', regex: true } }).matches).toBe(0);
  expect(code.answer('find', { file: 0, search: { ...plain, text: '(' } })).toEqual([
    { line: 0, column: 5, length: 1 },
    { line: 0, column: 21, length: 1 },
  ]);
});

test('a line number of either side leads to its line', () => {
  const code = new DiffCode(
    parseDiff(['diff --git a/a.txt b/a.txt', '@@ -5,2 +5,2 @@', ' same', '-old', '+new'].join('\n')),
  );
  expect(code.answer('lineNumbered', { file: 0, side: 'L', number: 6 })).toBe(1);
  expect(code.answer('lineNumbered', { file: 0, side: 'R', number: 6 })).toBe(2);
  expect(code.answer('lineNumbered', { file: 0, side: 'R', number: 99 })).toBeNull();
});

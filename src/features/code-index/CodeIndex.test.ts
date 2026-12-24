import { parsePatchFiles } from '@pierre/diffs';
import { expect, test } from 'bun:test';
import { CodeIndex } from './CodeIndex';
import type { Search } from './searchPattern';

function filesOf(patch: string) {
  return parsePatchFiles(patch + '\n').flatMap(({ files }) => files);
}

/** The code of a diff that adds these files. */
function added(files: Record<string, string[]>): CodeIndex {
  const text = Object.entries(files).flatMap(([path, lines]) => [
    `diff --git a/${path} b/${path}`,
    'new file mode 100644',
    '--- /dev/null',
    `+++ b/${path}`,
    `@@ -0,0 +1,${lines.length} @@`,
    ...lines.map(line => `+${line}`),
  ]);
  return new CodeIndex(filesOf(text.join('\n')));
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
  const word = { path: 'shop/order.go', side: 'additions', line: 4, column: 1, name: 'Take' } as const;
  expect(code.definition(word)).toEqual({
    path: 'shop/stock.go',
    word: { path: 'shop/stock.go', side: 'additions', line: 4, column: 5, name: 'Take' },
    here: false,
  });
  const card = code.card(word)!;
  expect(card.comment).toBe('Take removes one.');
  // Neither the comment nor the string counts.
  expect(card.useCount).toBe(1);
  expect(card.uses[0].uses[0]).toMatchObject({
    code: { line: 4, text: 'Take("Take")', marks: [[0, 4]] },
    within: 'Order',
  });
});

test('names and import paths of TypeScript lead to the other file', () => {
  const code = added({
    'src/price.ts': ['export function price(count: number): number {', '  return count * 2;', '}'],
    'src/card.ts': ["import { price } from './price';", 'export const total = price(3);'],
  });
  const inCard = { path: 'src/card.ts', side: 'additions' } as const;
  expect(code.definition({ ...inCard, line: 2, column: 21, name: 'price' })?.word).toMatchObject({
    path: 'src/price.ts',
    line: 1,
  });
  expect(code.definition({ ...inCard, line: 1, column: 23, name: './price', module: true })).toEqual({
    path: 'src/price.ts',
    word: null,
    here: false,
  });
  expect(code.outline('src/price.ts').functions.map(({ name }) => name)).toEqual(['price']);
});

test('a name the diff does not declare has no definition', () => {
  const code = added({ 'a.go': ['package a', 'func Run() { fmt.Println() }'] });
  expect(code.definition({ path: 'a.go', side: 'additions', line: 2, column: 17, name: 'Println' })).toBeNull();
});

test('a function named only on a hunk header is in the outline, with what changed in it', () => {
  const code = new CodeIndex(
    filesOf(
      [
        'diff --git a/a.go b/a.go',
        '--- a/a.go',
        '+++ b/a.go',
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
  expect(code.outline('a.go').functions).toMatchObject([
    {
      name: 'Run',
      owner: 'Server',
      declared: null,
      additions: 2,
      deletions: 1,
      stretches: [{ additions: [10, 13], deletions: [10, 12] }],
    },
  ]);
});

test('Python functions are listed and its classes are not', () => {
  const code = added({ 'a.py': ['class Shop:', '    def open(self):', '        pass', 'def main():', '    pass'] });
  expect(code.outline('a.py').functions.map(({ name }) => name)).toEqual(['open', 'main']);
});

test('search marks what it finds, and takes a broken expression as nothing found', () => {
  const code = added({ 'a.ts': ['  if (a < b && a) run();'] });
  const { files, matchCount } = code.search({ ...plain, text: 'a', wholeWord: true });
  expect(matchCount).toBe(2);
  expect(files[0].hits[0].code).toMatchObject({
    from: 2,
    text: 'if (a < b && a) run();',
    marks: [
      [4, 5],
      [13, 14],
    ],
  });
  expect(code.search({ ...plain, text: '(', regex: true }).matchCount).toBe(0);
  expect(code.find('a.ts', { ...plain, text: '(' }).map(({ column }) => column)).toEqual([5, 21]);
});

test('a line in both files is found by its number in either', () => {
  const patch = ['--- a/a.py', '+++ b/a.py', '@@ -5,2 +7,3 @@', ' x = f(1)', '-y = 1', '+def f(n):', '+    # f', ''];
  const code = new CodeIndex(filesOf(['diff --git a/a.py b/a.py', ...patch].join('\n')));
  for (const [side, line] of [
    ['deletions', 5],
    ['additions', 7],
  ] as const)
    expect(code.definition({ path: 'a.py', side, line, column: 4, name: 'f' })?.word?.line).toBe(8);
  // A comment names nothing.
  expect(code.definition({ path: 'a.py', side: 'additions', line: 9, column: 6, name: 'f' })).toBeNull();
});

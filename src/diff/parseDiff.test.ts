import { expect, test } from 'bun:test';
import { parseDiff, parseHunk } from './parseDiff';

test('reads a changed file into numbered lines', () => {
  const [file] = parseDiff(
    [
      'diff --git a/src/main.go b/src/main.go',
      'index 1839acb..dae02e4 100644',
      '--- a/src/main.go',
      '+++ b/src/main.go',
      '@@ -5,4 +5,5 @@ import (',
      ' \t"errors"',
      '-\t"fmt"',
      '+\t"io"',
      '+\t"log"',
      ' \t"mime"',
      ' )',
      '',
    ].join('\n'),
  );
  expect(file).toMatchObject({ path: 'src/main.go', status: 'modified', additions: 2, deletions: 1 });
  expect(file.hunks[0].header).toBe('@@ -5,4 +5,5 @@ import (');
  expect(file.hunks[0].lines.map(line => [line.kind, line.oldNumber, line.newNumber, line.text])).toEqual([
    ['context', 5, 5, '\t"errors"'],
    ['delete', 6, 0, '\t"fmt"'],
    ['add', 0, 6, '\t"io"'],
    ['add', 0, 7, '\t"log"'],
    ['context', 7, 8, '\t"mime"'],
    ['context', 8, 9, ')'],
  ]);
});

test('a deleted line that looks like a file header stays a line', () => {
  // "-- a/notes.sql" deleted and "++ b/notes.sql" added read as "--- a/…" and "+++ b/…".
  const files = parseDiff(
    [
      'diff --git a/notes.sql b/notes.sql',
      '--- a/notes.sql',
      '+++ b/notes.sql',
      '@@ -1,2 +1,2 @@',
      '--- a/notes.sql',
      '+++ b/notes.sql',
      ' select 1;',
      'diff --git a/other.txt b/other.txt',
      'new file mode 100644',
      '--- /dev/null',
      '+++ b/other.txt',
      '@@ -0,0 +1 @@',
      '+hello',
    ].join('\n'),
  );
  expect(files.map(file => file.path)).toEqual(['notes.sql', 'other.txt']);
  expect(files[0].hunks[0].lines.map(line => line.text)).toEqual(['-- a/notes.sql', '++ b/notes.sql', 'select 1;']);
  expect(files[1]).toMatchObject({ status: 'added', additions: 1 });
  expect(files[1].hunks[0].lines[0]).toMatchObject({ kind: 'add', newNumber: 1, text: 'hello' });
});

test('renames, deletions, binary files and files with no lines', () => {
  const files = parseDiff(
    [
      'diff --git a/old name.txt b/new name.txt',
      'similarity index 100%',
      'rename from old name.txt',
      'rename to new name.txt',
      'diff --git a/gone.txt b/gone.txt',
      'deleted file mode 100644',
      'index e69de29..0000000',
      '--- a/gone.txt',
      '+++ /dev/null',
      '@@ -1 +0,0 @@',
      '-bye',
      'diff --git a/logo.png b/logo.png',
      'index 1111111..2222222 100644',
      'Binary files a/logo.png and b/logo.png differ',
      'diff --git a/run.sh b/run.sh',
      'old mode 100644',
      'new mode 100755',
    ].join('\n'),
  );
  expect(files).toMatchObject([
    { path: 'new name.txt', previousPath: 'old name.txt', status: 'renamed', hunks: [] },
    { path: 'gone.txt', status: 'deleted', deletions: 1 },
    { path: 'logo.png', binary: true, hunks: [] },
    { path: 'run.sh', status: 'modified', hunks: [] },
  ]);
});

test('a path with a space is not cut at the space', () => {
  const [file] = parseDiff('diff --git a/docs/read me b/x.md b/docs/read me b/x.md\nindex 1..2 100644\n');
  expect(file.path).toBe('docs/read me b/x.md');
});

test('a quoted path is unquoted, octal bytes and all', () => {
  const [file] = parseDiff(
    'diff --git "a/caf\\303\\251/\\"menu\\".txt" "b/caf\\303\\251/\\"menu\\".txt"\nnew file mode 100644\n',
  );
  expect(file.path).toBe('café/"menu".txt');
});

test('marks the line a file ends on without a line break', () => {
  const [file] = parseDiff(
    [
      'diff --git a/a.txt b/a.txt',
      '--- a/a.txt',
      '+++ b/a.txt',
      '@@ -1 +1 @@',
      '-old',
      '\\ No newline at end of file',
      '+new',
      '\\ No newline at end of file',
    ].join('\n'),
  );
  expect(file.hunks[0].lines).toMatchObject([
    { kind: 'delete', text: 'old', noNewline: true },
    { kind: 'add', text: 'new', noNewline: true },
  ]);
});

test('a hunk on its own may stop before its header says it should', () => {
  // GitHub cuts the hunk sent with a review comment at the line commented on.
  const hunk = parseHunk('@@ -305,6 +305,13 @@ func (c *cache) switchTo() {\n \tc.rewind(target)\n+\t// new');
  expect(hunk?.lines).toMatchObject([
    { kind: 'context', oldNumber: 305, newNumber: 305 },
    { kind: 'add', newNumber: 306, text: '\t// new' },
  ]);
  expect(parseHunk('not a hunk')).toBeNull();
});

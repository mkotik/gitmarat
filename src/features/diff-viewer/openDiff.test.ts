import { expect, test } from 'bun:test';
import { openDiff } from './openDiff';

test('says why a file has no lines, and reads the names Git puts in quotes', () => {
  const { files } = openDiff(
    [
      'diff --git a/x y.ts b/z w.ts',
      'similarity index 100%',
      'rename from x y.ts',
      'rename to z w.ts',
      'diff --git a/b.png b/b.png',
      'index 1111111..2222222 100644',
      'Binary files a/b.png and b/b.png differ',
      'diff --git a/run.sh b/run.sh',
      'old mode 100644',
      'new mode 100755',
      'diff --git a/e.txt b/e.txt',
      'new file mode 100644',
      'index 0000000..e69de29',
      'diff --git "a/caf\\303\\251.txt" "b/caf\\303\\251.txt"',
      'index 1111111..2222222 100644',
      '--- "a/caf\\303\\251.txt"',
      '+++ "b/caf\\303\\251.txt"',
      '@@ -1 +1,2 @@',
      '-a',
      '+b',
      '+c',
      '',
    ].join('\n'),
  );
  expect(files.map(({ path, status, note }) => [path, status, note])).toEqual([
    ['z w.ts', 'renamed', 'Renamed without changes'],
    ['b.png', 'modified', 'Binary file not shown'],
    ['run.sh', 'modified', 'Mode changed from 100644 to 100755'],
    ['e.txt', 'added', 'Empty file'],
    ['café.txt', 'modified', null],
  ]);
  expect(files[0].previousPath).toBe('x y.ts');
  expect(files[4]).toMatchObject({ additions: 2, deletions: 1 });
});

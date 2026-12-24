/** The last lines of a hunk as a hunk of their own, with a header that counts them. */
export function lastLinesOf(hunk: string, count: number): string | null {
  const [header, ...all] = hunk.split('\n');
  const starts = /^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/.exec(header);
  if (!starts) return null;
  const lines = all.filter(line => !line.startsWith('\\'));
  const shown = lines.slice(-count);
  const left = lines.slice(0, -count);
  // Lines with a plus are in the new file only, and those with a minus in the old one only.
  const inOld = (some: string[]): number => some.filter(line => !line.startsWith('+')).length;
  const inNew = (some: string[]): number => some.filter(line => !line.startsWith('-')).length;
  const oldStart = Number(starts[1]) + inOld(left);
  const newStart = Number(starts[2]) + inNew(left);
  return [`@@ -${oldStart},${inOld(shown)} +${newStart},${inNew(shown)} @@`, ...shown].join('\n');
}

import type { Definition, PackageLine, SymbolIndex } from './buildIndex';
import { quote } from './describe';
import { declaresFunction, familyOf, isGo } from './patterns';
import { targetOf } from './resolve';
import type { Access, OutlineEntry, PackageName } from './types';

const accessRank: Record<Access, number> = { public: 0, protected: 1, '': 2, private: 3 };

/** The `index` of the first and the last line that show some of an entry. */
type Stretch = OutlineEntry['stretches'][number];

/** Whether a definition belongs in the outline: a function that is not inside another one. */
function isListed(found: Definition): boolean {
  if (found.kind === 'method') return true;
  if (found.kind !== 'global' || !found.callable) return false;
  return familyOf(found.line.path) === 'script' || declaresFunction(found.line.text, found.column);
}

function stretchOf(index: SymbolIndex, { line, span, inside }: Definition): Stretch {
  const first = Math.min((span?.[0] ?? line).index, line.index);
  let last = inside?.[1] ?? (span?.[2] ?? line).index;
  // A body the hunk cuts off runs to the end of the hunk.
  if (last === Infinity) for (last = line.index; index.lines[last + 1]?.run === line.run;) last++;
  return [first, last];
}

/** The line an entry goes to when it is picked. */
export function lineOfEntry({ home }: OutlineEntry): number {
  return 'inside' in home ? home.inside[0] : home.line.index;
}

/**
 * The functions of one file that the diff shows: those it declares, by signature, and those a
 * hunk starts in the middle of, which only the hunk header names. In a language that says how
 * open a function is, the most open come first.
 */
export function outline(index: SymbolIndex, path: string): OutlineEntry[] {
  const entries = new Map<string, OutlineEntry>();
  const withAccess = isGo(path) || familyOf(path) === 'java';
  for (const found of index.byFile.get(path) ?? []) {
    if (!isListed(found)) continue;
    const signature = quote(index, found, 40)
      .pieces.map(piece => piece.line.text.slice(piece.from, piece.to).trim())
      .join(' ');
    const key = `${found.owner} ${signature.replace(/\s+/g, ' ')}`;
    const stretch = stretchOf(index, found);
    const known = entries.get(key);
    if (!known) {
      entries.set(key, {
        name: found.name,
        owner: found.owner,
        access: withAccess ? (found.access ?? '') : null,
        home: targetOf(found),
        stretches: [stretch],
      });
      continue;
    }
    known.stretches.push(stretch);
    // Taken out and put back unchanged: the line that stays is the one to go to.
    if ('line' in known.home && known.home.line.kind === 'delete' && found.line.kind !== 'delete')
      known.home = targetOf(found);
  }

  const declared = [...entries.values()];
  for (const head of index.heads.get(path) ?? []) {
    const same = (entry: OutlineEntry): boolean => entry.name === head.name && entry.owner === head.owner;
    // As the file stands before how it was.
    const known =
      declared.find(entry => same(entry) && 'line' in entry.home && entry.home.line.kind !== 'delete') ??
      declared.find(same);
    if (known) {
      known.stretches.push(head.inside);
      continue;
    }
    const access = !withAccess ? null : /^[A-Z]/.test(head.name) ? 'public' : 'private';
    declared.push({ name: head.name, owner: head.owner, access, home: head, stretches: [head.inside] });
  }
  return declared.sort(
    (one, two) =>
      (one.access === null ? 0 : accessRank[one.access]) - (two.access === null ? 0 : accessRank[two.access]) ||
      lineOfEntry(one) - lineOfEntry(two),
  );
}

/**
 * The package of a Go file, or null when nothing hints at it. Its own `package` line settles it.
 * Then a file beside it, since a folder holds one package and its `_test` twin: a test file can
 * be in either, so there it is a guess. Then `main` for a file with a `main` function, and last
 * the name of the folder, both guesses too.
 */
export function packageOf(index: SymbolIndex, path: string): PackageName | null {
  const folder = (file: string): string => file.slice(0, file.lastIndexOf('/') + 1);
  // A file that is listed has at least one `package` line. As the file stands before how it was.
  const said = (lines: PackageLine[]): string => (lines.find(({ line }) => line.kind !== 'delete') ?? lines[0]).name;
  const own = index.packages.get(path);
  if (own) return { name: said(own), sure: true };
  for (const [other, lines] of index.packages) {
    if (folder(other) === folder(path))
      return { name: said(lines).replace(/_test$/, ''), sure: !path.endsWith('_test.go') };
  }
  if (index.methods.get(path)?.some(found => found.name === 'main' && !found.owner))
    return { name: 'main', sure: false };
  const name = /(?:^|\/)([A-Za-z_]\w*)\/$/.exec(folder(path))?.[1];
  return name ? { name, sure: false } : null;
}

import type { CodeLine } from '@/features/code-index/CodeLine';
import type { Definition, SymbolIndex } from './buildIndex';
import { lookup, moduleFile } from './lookup';
import type { Hit } from './lookup';
import { familyOf } from './patterns';
import type { LineTarget, Target, Use, Word } from './types';

/** What `resolve` answers with for a definition, or for a file. */
export function targetOf(found: Definition, line?: CodeLine): LineTarget;
export function targetOf(found: Hit, line?: CodeLine): Target;
export function targetOf(found: Hit, line?: CodeLine): Target {
  if (found.line === undefined) return { path: found.path, here: false, callable: false, described: false };
  return {
    line: found.line,
    column: found.column,
    name: found.name,
    path: found.line.path,
    span: found.span,
    ends: found.ends,
    here: found.line === line,
    callable: found.kind === 'method' || found.callable === true,
    described: found.callable === true || (found.kind !== 'local' && found.kind !== 'import'),
  };
}

/** The file that an import path in quotes points to, as a target. */
export function resolveModule(index: SymbolIndex, module: string, from: string): Target | null {
  const file = moduleFile(index, module, from);
  return file && targetOf(file);
}

/**
 * Where a word is defined: a line, or only a file, or null. `here` says it is defined on this
 * very line. With `sure`, a likely answer is no answer.
 */
export function resolve(index: SymbolIndex, at: Word, sure?: boolean): Target | null {
  const { line, column, name } = at;
  const own = index.names.get(name)?.find(found => found.line === line && found.column === column);
  const found = own ?? lookup(index, at, sure);
  return found && targetOf(found, line);
}

/**
 * The lines that use the declaration `target` (from `resolve`), in page order, each with the
 * matches on that line. The declaration itself is not one of them. Only names are compared here:
 * the caller knows which of them sit in comments and strings. A list of uses has no room for
 * guesses, so each one has to be sure.
 */
export function uses(index: SymbolIndex, target: Target): Use[] {
  if (target.name === undefined) return [];
  const name = target.name.replace(/\$/g, '\\$');
  // Lombok and records: `getTitle()` is a use of the field `title`.
  const accessors =
    familyOf(target.path) === 'java' && /^[a-z]/.test(name)
      ? `|(?:get|set|is|with)${name[0].toUpperCase()}${name.slice(1)}`
      : '';
  const word = new RegExp(`(?<![\\w$])(?:${name}${accessors})(?![\\w$])`, 'g');
  const stem = target.name.slice(1);
  const lines: Use[] = [];
  for (const line of index.lines) {
    if (!line.text.includes(stem)) continue;
    const found: RegExpExecArray[] = [];
    for (const match of line.text.matchAll(word)) {
      if (line === target.line && match.index === target.column) continue;
      const at = resolve(index, { line, column: match.index, name: match[0] }, true);
      if (at && at.line === target.line && at.column === target.column) found.push(match);
    }
    if (found.length) lines.push({ line, found });
  }
  return lines;
}

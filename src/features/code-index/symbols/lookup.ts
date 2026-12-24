import type { CodeLine } from '@/features/code-index/CodeLine';
import { isType } from './buildIndex';
import type { Definition, SymbolIndex } from './buildIndex';
import { baseName, familyOf } from './patterns';
import type { Word } from './types';

/** An answer that is a file and nothing more, as for a type named after a file the patches touch. */
export interface FileHit {
  path: string;
  line?: undefined;
  kind?: undefined;
  type?: undefined;
}

export type Hit = Definition | FileHit;

/** `isTag` says the name is a component taken from an opening tag, not the word at `column`. */
export interface Asked extends Word {
  isTag?: boolean;
}

interface Receiver {
  name: string;
  column: number;
  called: boolean;
}

// The file a module path points to, if the patches have it.
function modulePath(index: SymbolIndex, module: string | undefined, from: string): string | undefined {
  if (!module) return undefined;
  if (familyOf(from) === 'java')
    return [...index.files].find(path => path === `${module}.java` || path.endsWith(`/${module}.java`));
  let wanted = module.replace(/\.[cm]?[jt]sx?$/, '');
  const relative = wanted.startsWith('.');
  if (relative) {
    const parts = from.split('/').slice(0, -1);
    for (const part of wanted.split('/')) {
      if (part === '..') parts.pop();
      else if (part && part !== '.') parts.push(part);
    }
    wanted = parts.join('/');
  } else {
    wanted = wanted.replace(/^[@~#]?\//, '');
    if (wanted === module && !module.includes('/')) return undefined;
  }
  return [...index.files].find(path => {
    if (familyOf(path) !== 'script' && path !== module) return false;
    const stem = path.replace(/(?:\/index)?(?:\.d)?\.[cm]?[jt]sx?$/, '');
    return stem === wanted || (!relative && stem.endsWith(`/${wanted}`));
  });
}

// The file an import path in quotes points to.
export function moduleFile(index: SymbolIndex, module: string, from: string): { path: string } | null {
  const path = modulePath(index, module, from);
  return path ? { path } : null;
}

// Where a name is declared. `sure` leaves out guesses.
export function lookup(index: SymbolIndex, { line, column, name, isTag }: Asked, sure?: boolean): Hit | null {
  const family = familyOf(line.path);
  const here = line.index;
  const before = line.text.slice(0, column);
  const after = line.text.slice(column + name.length);
  const named = (word: string): Definition[] => index.names.get(word) ?? [];
  const all = named(name);

  // Prefer this file, then the side of the diff the reader is on, then declaring keywords.
  function best(list: Definition[]): Definition | null {
    let top: Definition | null = null;
    let topScore = -1;
    for (const found of list) {
      const score =
        (found.line.path === line.path ? 4 : 0) +
        ((found.line.kind === 'delete') === (line.kind === 'delete') || found.line.kind === 'context' ? 2 : 0) +
        (found.strong === false ? 0 : 1);
      if (score > topScore) {
        top = found;
        topScore = score;
      }
    }
    return top;
  }
  if (!family) return best(all.filter(found => !familyOf(found.line.path)));

  const related = all.filter(found => familyOf(found.line.path) === family);
  const fileNamed = (word: string): FileHit | undefined => {
    if (!/^[A-Z]/.test(word)) return undefined;
    for (const path of index.files) if (familyOf(path) === family && baseName(path) === word) return { path };
    return undefined;
  };
  const isMember = (found: Definition): boolean => found.kind === 'method' || found.kind === 'field';

  // The type itself, what it extends, then what extends it.
  function relatives(type: string): string[] {
    const seen = [type];
    for (const word of seen)
      for (const found of named(word))
        if (isType(found)) for (const parent of found.supers) if (!seen.includes(parent)) seen.push(parent);
    for (const found of index.types)
      if (found.supers.includes(type) && !seen.includes(found.name)) seen.push(found.name);
    return seen;
  }
  // Lombok and records: `getTitle()` and `title()` lead to the field `title`.
  const property = /^(?:get|set|is|with)([A-Z])(.*)$/.exec(name);
  const accessor =
    family === 'java' && property
      ? named(property[1].toLowerCase() + property[2]).filter(found => found.kind === 'field')
      : [];
  function memberOf(type: string): Definition | null {
    for (const owner of relatives(type)) {
      const found =
        best(related.filter(item => isMember(item) && item.owner === owner)) ??
        best(accessor.filter(item => item.owner === owner));
      if (found) return found;
    }
    return null;
  }
  const isKnown = (type: string): boolean =>
    named(type).some(found => found.kind === 'type') || fileNamed(type) !== undefined || index.owners.has(type);
  function enclosing(): string | undefined {
    const around = index.bodies.filter(body => body.path === line.path && body.from <= here && here <= body.to);
    return around.at(-1)?.name ?? (family === 'java' ? baseName(line.path) : undefined);
  }
  function imported(found: Definition): Hit | null {
    const path = modulePath(index, found.module, found.line.path);
    const word = found.imported === 'default' || found.imported === '*' ? found.name : found.imported;
    const outside =
      word === undefined
        ? []
        : named(word).filter(
            item =>
              familyOf(item.line.path) === family &&
              (item.kind === 'type' || item.kind === 'global' || (family === 'java' && item.kind === 'method')),
          );
    return (
      best(outside.filter(item => item.line.path === path)) ??
      (path && !/(?:^|\/)index\.\w+$/.test(path) ? { path } : best(outside)) ??
      (path ? { path } : null)
    );
  }

  // The packages in `import com.foodbridge.entity.Donation` are not members of anything.
  const packaged = family === 'java' && /^\s*(?:import|package)\s/.test(before);
  if (packaged && /^[a-z]/.test(name)) return null;
  const dotted = !packaged && /(?:^|[^.])(?:\?\.|\.|::)\s*$/.test(before);
  if (dotted) {
    const receiver = receiverOf(before.replace(/(?:\?\.|\.|::)\s*$/, ''));
    let type: string | undefined;
    if (receiver?.name === 'this' || receiver?.name === 'super') type = enclosing();
    else if (receiver) {
      const target = lookup(index, { line, column: receiver.column, name: receiver.name }, sure);
      const source =
        target?.kind === 'import'
          ? target
          : named(receiver.name).find(found => found.kind === 'import' && found.line.path === line.path);
      if (source) {
        const path = modulePath(index, source.module, line.path);
        const found =
          path &&
          best(related.filter(item => item.line.path === path && item.kind !== 'local' && item.kind !== 'import'));
        if (found) return found;
      }
      if (target?.kind === 'type') type = target.name;
      else if (target?.type) type = target.type;
      else if (target && !receiver.called && related.some(found => found.owner === receiver.name)) type = receiver.name;
      else if (/^[A-Z]/.test(receiver.name)) type = receiver.name;
      // `donationService` is most likely a DonationService, even when its declaration is not shown.
      else if (!target && !receiver.called) {
        const guess = receiver.name[0].toUpperCase() + receiver.name.slice(1);
        if (isKnown(guess)) type = guess;
      }
    }
    if (type) return isKnown(type) ? memberOf(type) : null;
    // With nothing known about the receiver, any member of that name is a guess: good enough to
    // follow on screen, not worth listing as a use.
    return sure ? null : (best(related.filter(isMember)) ?? best(accessor));
  }

  if (family === 'script' && !isTag) {
    // A JSX attribute leads to the prop: in the component's Props type, or where it is unpacked.
    const component =
      /^=[{"'`]/.test(after) || /^\s*(?:\/?>|$|\w+[=\s])/.test(after) ? openTag(index, line, before) : undefined;
    if (component !== undefined && !/=\s*$/.test(before)) {
      if (!/^[A-Z]/.test(component)) return null;
      const home = lookup(index, { line, column: 0, name: component, isTag: true }, sure);
      const path = !home ? undefined : home.line === undefined ? home.path : home.line.path;
      return (
        best(related.filter(found => found.kind === 'field' && found.owner === `${component}Props`)) ??
        best(related.filter(found => found.kind === 'field' && found.owner && found.line.path === path)) ??
        best(related.filter(found => found.kind === 'local' && found.line.path === path && path !== line.path))
      );
    }
    // The key in `{ title: value }`, not a variable called title.
    if (/^\??:(?!:)/.test(after) && /(?:^|[{,])\s*$/.test(before))
      return best(related.filter(found => found.kind === 'field'));
  }

  // A scope the hunk cut off runs on into later hunks, until one shows another method starting.
  const isOver = (found: Definition): boolean =>
    found.to === Infinity &&
    found.line.run !== line.run &&
    index.starts.some(
      start =>
        start.path === line.path &&
        start.run !== found.line.run &&
        start.index > found.line.index &&
        start.index <= here,
    );
  let local: Definition | null = null;
  let localFrom = 0;
  for (const found of related) {
    if (found.kind !== 'local' || found.line.path !== line.path) continue;
    const { from, to } = found;
    if (from === undefined || to === undefined || from > here || to < here) continue;
    if ((found.line.kind === 'delete' && line.kind === 'add') || (found.line.kind === 'add' && line.kind === 'delete'))
      continue;
    if ((!local || from >= localFrom) && !isOver(found)) {
      local = found;
      localFrom = from;
    }
  }
  if (local) return local;

  const own = enclosing();
  if (own && family === 'java' && /^[a-z_$]|^[A-Z0-9_$]+$/.test(name)) {
    const member = memberOf(own);
    if (member) return member;
  }
  const top = related.filter(found => found.kind === 'type' || found.kind === 'global');
  const inThisFile = best(top.filter(found => found.line.path === line.path));
  if (inThisFile) return inThisFile;
  const source = best(related.filter(found => found.kind === 'import' && found.line.path === line.path));
  if (source) return imported(source) ?? source;
  return best(top) ?? fileNamed(name) ?? null;
}

// What stands before a dot: `service` in `service.`, or `find` in `find(id).`.
function receiverOf(text: string): Receiver | null {
  let end = text.trimEnd().length;
  let called = false;
  if (text[end - 1] === ')') {
    let nested = 0;
    called = true;
    while (end > 0) {
      end--;
      if (text[end] === ')') nested++;
      else if (text[end] === '(' && !--nested) break;
    }
    if (nested) return null;
  }
  const word = /[A-Za-z_$][\w$]*$/.exec(text.slice(0, end).replace(/[!?]$/, ''));
  return word && { name: word[0], column: word.index, called };
}

// The JSX element whose opening tag the text before a word is still inside, or undefined.
function openTag(index: SymbolIndex, line: CodeLine, before: string): string | undefined {
  let rows = 0;
  let text = before;
  for (let i = line.index; ;) {
    // Drop `{...}` values and strings, which may hold arrows and comparisons.
    const plain = text
      .replace(/=>/g, '')
      .replace(/"[^"]*"|'[^']*'/g, '""')
      .replace(/\{[^{}]*\}/g, '')
      .replace(/\{[^{}]*\}/g, '');
    const tag = /<([A-Za-z][\w.$]*)(?![^]*<)([^>]*)$/.exec(plain);
    if (tag)
      return /[{(;]/.test(tag[2]) || /\w$/.test(plain.slice(0, tag.index)) || !/^\s/.test(tag[2]) ? undefined : tag[1];
    if (/[>;(]/.test(plain) || ++rows > 25) return undefined;
    i--;
    const previous = index.lines[i];
    if (!previous || previous.run !== line.run) return undefined;
    text = `${previous.text} `;
    if (previous.kind === 'delete' && line.kind !== 'delete') text = '';
  }
}

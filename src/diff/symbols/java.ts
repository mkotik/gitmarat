import { javaKeywords, javaModifiers, javaTypes } from './patterns';
import type { FoundExtras, Reader, TokenRange } from './reader';
import type { Access } from './types';

export function readJava(reader: Reader): void {
  const {
    texts,
    tokens,
    match,
    parent,
    bodies,
    text,
    isName,
    add,
    scopeEnd,
    ownerOf,
    bodyOf,
    bodyEnd,
    lead,
    lineEnd,
    upTo,
  } = reader;
  const records = new Map<number, string>();
  const doneEnums = new Set<number>();

  // The type name when a type ends at token `j`, as in `Map<String, Donation>` or `int`.
  function typeAt(j: number): string | null {
    const t = text(j);
    if (t === '...') return typeAt(j - 1) && 'array';
    if (t === ']') return text(j - 1) === '[' && typeAt(j - 2) ? 'array' : null;
    if (t === '>') {
      let nested = 0;
      for (let k = j; k >= 0; k--) {
        if (text(k) === '>') nested++;
        else if (text(k) === '<' && !--nested) return isName(k - 1) ? typeAt(k - 1) : null;
        else if (!isName(k) && !/^[,.?[\]&@<]$/.test(text(k) ?? '')) return null;
      }
      return null;
    }
    return isName(j) && !javaKeywords.has(t) && text(j - 1) !== '@' ? tokens[j].t : null;
  }

  // Where the type ending at token `j` starts: `Map` in `Map<String, Donation>`.
  function typeStart(j: number): number {
    const t = text(j);
    if (t === '...') return typeStart(j - 1);
    if (t === ']') return typeStart(j - 2);
    if (t === '>') {
      for (let k = j, nested = 0; k >= 0; k--) {
        if (text(k) === '>') nested++;
        else if (text(k) === '<' && !--nested) return typeStart(k - 1);
      }
    }
    while (text(j - 1) === '.' && isName(j - 2)) j -= 2;
    return j;
  }

  function hasModifier(i: number): boolean {
    for (let k = i - 1; k >= 0 && !/^[;{}]$/.test(text(k) ?? ''); k--) if (javaModifiers.has(text(k))) return true;
    return false;
  }

  for (let i = 0; i < tokens.length; i++) {
    const t = text(i);
    if (t === ';' && bodies.get(parent[i])?.isEnum) doneEnums.add(parent[i]);
    if (t === '->') {
      const to = bodyEnd(i - 1, i);
      if (isName(i - 1) && !/^(?:case|,)$/.test(text(i - 2) ?? '') && !javaKeywords.has(text(i - 1)))
        add(i - 1, 'local', { from: i - 1, to });
      else if (text(i - 1) === ')') {
        const open = match[i - 1];
        for (let k = open + 1; k < i - 1 && open >= 0; k++) {
          if (isName(k) && /^[(,]$/.test(text(k - 1) ?? '') && /^[),]$/.test(text(k + 1) ?? ''))
            add(k, 'local', { from: open, to });
        }
      }
      continue;
    }
    if (t === undefined || !isName(i)) continue;

    if (t === 'import') {
      const isStatic = text(i + 1) === 'static';
      const parts: number[] = [];
      for (i += isStatic ? 2 : 1; isName(i) || text(i) === '.' || text(i) === '*'; i++)
        if (text(i) !== '.') parts.push(i);
      const last = parts.at(-1);
      if (last && text(last) !== '*') {
        const names = parts.map(part => tokens[part].t);
        add(last, 'import', { module: (isStatic ? names.slice(0, -1) : names).join('/'), imported: tokens[last].t });
      }
      continue;
    }
    if (
      javaTypes.has(t) &&
      isName(i + 1) &&
      text(i - 1) !== '.' &&
      (t !== 'record' || /^[(<]$/.test(text(i + 2) ?? ''))
    ) {
      const name = tokens[i + 1].t;
      const supers: string[] = [];
      let listing = false;
      let nested = 0;
      let k = i + 2;
      for (; k < tokens.length && text(k) !== '{' && text(k) !== ';'; k++) {
        if (text(k) === '(') {
          records.set(k, name);
          k = match[k];
        } else if (text(k) === '<') nested++;
        else if (text(k) === '>') nested--;
        else if (text(k) === 'extends' || text(k) === 'implements') listing = !nested;
        else if (listing && !nested && isName(k) && text(k + 1) !== '.') supers.push(tokens[k].t);
      }
      if (text(k) === '{') bodies.set(k, { name, isEnum: t === 'enum', isInterface: t === 'interface' });
      const show: TokenRange = [lead(i, javaModifiers), upTo(k)];
      add(++i, 'type', { supers, show });
      continue;
    }
    if (javaKeywords.has(t)) continue;

    const before = text(i - 1);
    const after = text(i + 1);
    const body = bodies.get(parent[i]);
    if (body?.isEnum && !doneEnums.has(parent[i]) && /^[{,)]$/.test(before ?? '') && /^[,(;{}]$/.test(after ?? '')) {
      add(i, 'field', {
        owner: body.name,
        type: body.name,
        show: [i, after === '(' ? Math.min(match[i + 1], tokens.length - 1) : i],
      });
      continue;
    }
    const type = typeAt(i - 1);
    if (after === '(') {
      let end = match[i + 1] + 1;
      if (text(end) === 'throws') while (end < tokens.length && !/^[;{]$/.test(text(end) ?? '')) end++;
      const ends = text(end);
      const declared = type
        ? ends === undefined || /^(?:[{;]|default)$/.test(ends)
        : ends === '{' &&
          (before === undefined || /^[;{})>]$/.test(before) || javaModifiers.has(before) || text(i - 2) === '@');
      if (declared) {
        // The type parameters of `public <T> T parse(...)` sit between the modifiers and the type.
        let start = type ? typeStart(i - 1) : i;
        if (text(start - 1) === '>') {
          for (let k = start - 1, nested = 0; k >= 0; k--) {
            if (text(k) === '>') nested++;
            else if (text(k) === '<' && !--nested) {
              start = k;
              break;
            }
          }
        }
        const first = lead(start, javaModifiers);
        // What an interface declares is public unless it says private.
        let access: Access = body?.isInterface ? 'public' : '';
        for (let k = first; k < start; k++) {
          const word = text(k);
          if (word === 'public' || word === 'protected' || word === 'private') access = word;
        }
        add(i, 'method', {
          owner: ownerOf(i),
          type: type ?? t,
          access,
          show: [first, upTo(end)],
          body: bodyOf(i, match[i + 1]),
        });
      }
      continue;
    }
    if (!type || !/^(?:[=;,:)&|]|\[)$/.test(after ?? ';')) continue;

    const known = type !== 'var' ? type : text(i + 1) === '=' && text(i + 2) === 'new' ? text(i + 3) : undefined;
    // `var` says nothing itself, so what it is given is quoted with it.
    const show: TokenRange = [lead(typeStart(i - 1), javaModifiers), type === 'var' ? lineEnd(i) : i];
    const p = parent[i];
    if (text(p) === '(') {
      if (records.has(p)) add(i, 'field', { owner: records.get(p), type: known, show });
      else
        add(i, 'local', {
          from: p,
          to:
            text(match[p] + 1) === ';'
              ? match[p]
              : /^(?:[{]|->|throws)$/.test(text(match[p] + 1) ?? '')
                ? bodyEnd(match[p], p)
                : scopeEnd(i),
          type: known,
          show,
        });
      continue;
    }
    // Above the first brace of a stretch, modifiers or shallow indentation mark a field.
    const isField = body !== undefined || (p < 0 && (hasModifier(i) || /^(?:\t| {0,4})\S/.test(texts[tokens[i].l])));
    const more: FoundExtras = isField
      ? { owner: ownerOf(i), type: known, show }
      : { from: i, to: scopeEnd(i), type: known, show };
    add(i, isField ? 'field' : 'local', more);
    for (let k = i + 1; text(k) === ',' && isName(k + 1) && /^[,;=]$/.test(text(k + 2) ?? ''); k += 2)
      add(k + 1, isField ? 'field' : 'local', more);
  }
}

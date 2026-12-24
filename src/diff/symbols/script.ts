import { scriptKeywords, scriptLead, scriptModifiers } from './patterns';
import type { FoundExtras, Reader, TokenRange } from './reader';

export function readScript(reader: Reader): void {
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
    afterHead,
    bodyOf,
    bodyEnd,
    lead,
    lineEnd,
    upTo,
  } = reader;

  // Collects the names bound by the pattern at `i` and returns the token after it.
  function bind(i: number, names: number[]): number {
    if (text(i) === '...') i++;
    if (isName(i)) {
      names.push(i);
      return i + 1;
    }
    const opener = text(i);
    if (opener !== '{' && opener !== '[') return i + 1;
    const end = match[i];
    for (let k = i + 1; k < end; k++) {
      if (text(k) === ',') continue;
      if (opener === '{' && text(k + 1) === ':') k = bind(k + 2, names);
      else if (opener === '{' && text(k) === '[') k = bind(match[k] + 2, names);
      else k = bind(k, names);
      while (k < end && text(k) !== ',') k = /^[([{]$/.test(text(k) ?? '') ? match[k] + 1 : k + 1;
    }
    return end + 1;
  }

  // `: Donation` gives Donation. Arrays and unions have no single type to look members up in.
  function annotation(k: number): string | undefined {
    if (text(k) !== ':' || !isName(k + 1)) return undefined;
    // A union the hunk cuts off after its bar reads like one with `undefined`.
    const optional = text(k + 2) === '|' && /^(?:null|undefined)$/.test(text(k + 3) ?? 'undefined');
    return optional || !/^[[|&.]$/.test(text(k + 2) ?? '') ? text(k + 1) : undefined;
  }

  // The token after the annotation at `k`, if there is one.
  function skipType(k: number): number {
    if (text(k) !== ':') return k;
    for (let nested = 0; k < tokens.length && (nested > 0 || !/^[=,;)]$/.test(text(k) ?? '')); k++) {
      if (text(k) === '<') nested++;
      else if (text(k) === '>') nested--;
      else if (/^[([{]$/.test(text(k) ?? '')) k = match[k];
    }
    return k;
  }

  function parameters(open: number, to: number): void {
    const end = match[open];
    for (let k = open + 1; k < end; k++) {
      while (text(k) === '@' || (scriptModifiers.has(text(k)) && isName(k + 1))) k++;
      const start = k;
      const names: number[] = [];
      const whole = isName(k);
      k = bind(k, names);
      if (text(k) === '?') k++;
      const type = whole ? annotation(k) : undefined;
      const typed = text(k) === ':';
      for (let nested = 0; k < end && (text(k) !== ',' || nested > 0); k++) {
        if (text(k) === '<') nested++;
        else if (text(k) === '>') nested--;
        else if (/^[([{]$/.test(text(k) ?? '')) k = match[k];
      }
      const show: TokenRange | undefined = typed ? [start, upTo(k)] : undefined;
      for (const name of names) add(name, 'local', { from: open, to, type, show });
    }
  }

  function isArrow(open: number): boolean {
    if (isName(open - 1) && !/^(?:async|return|default|of|in|await|case)$/.test(text(open - 1) ?? '')) return false;
    let k = match[open] + 1;
    if (text(k) === ':') {
      for (const stop = k + 60; k < stop && k < tokens.length && !/^(?:=>|[;,)=])$/.test(text(k) ?? ''); k++) {
        if (/^[([{]$/.test(text(k) ?? '')) k = match[k];
      }
    }
    return text(k) === '=>';
  }

  function skipGenerics(k: number): number {
    if (text(k) !== '<') return k;
    for (let nested = 0; k < tokens.length; k++) {
      if (text(k) === '<') nested++;
      else if (text(k) === '>' && !--nested) return k + 1;
    }
    return k;
  }

  const isTop = (i: number): boolean => parent[i] < 0 && /^\S/.test(texts[tokens[i].l]);
  function addVariable(at: number, keyword: number, more: FoundExtras): void {
    if (isTop(keyword)) add(at, 'global', more);
    else {
      const p = parent[keyword];
      const loop = text(p) === '(' && text(p - 1) === 'for';
      add(at, 'local', { from: keyword, to: loop ? bodyEnd(match[p], p) : scopeEnd(keyword), ...more });
    }
  }

  for (let i = 0; i < tokens.length; i++) {
    const t = text(i);
    if (t === '(') {
      if (isArrow(i) || text(i - 1) === 'catch') parameters(i, bodyEnd(match[i], i));
      continue;
    }
    if (t === undefined || !isName(i)) continue;
    const before = text(i - 1);
    const after = text(i + 1);

    if (t === 'import' && after !== '(' && after !== '.') {
      let end = i + 1;
      while (end < tokens.length && tokens[end].k !== 's' && text(end) !== ';') end++;
      const module = tokens[end]?.k === 's' ? tokens[end].t : '';
      for (let k = i + 1; k < end; k++) {
        if (!isName(k) || text(k) === 'from') continue;
        // `type` is the keyword in front of a name, a brace or a star, and where the hunk ends on it.
        const next = text(k + 1);
        if (text(k) === 'type' && next !== 'from' && (next === undefined || /^(?:[{*]|\w+)$/.test(next))) continue;
        if (next === 'as') {
          add(k + 2, 'import', { module, imported: tokens[k].t });
          k += 2;
        } else if (text(k) === 'as') add(++k, 'import', { module, imported: '*' });
        else add(k, 'import', { module, imported: parent[k] === parent[i] ? 'default' : tokens[k].t });
      }
      i = end;
      continue;
    }
    if (t === 'function') {
      const name = after === '*' ? i + 2 : i + 1;
      const open = skipGenerics(isName(name) ? name + 1 : name);
      if (text(open) !== '(') continue;
      if (isName(name)) {
        const show: TokenRange = [lead(i, scriptLead), upTo(afterHead(match[open]))];
        const body = bodyOf(name, match[open]);
        if (isTop(i)) add(name, 'global', { show, callable: true, body });
        else add(name, 'local', { from: Math.max(parent[i], 0), to: scopeEnd(i), show, callable: true, body });
      }
      parameters(open, bodyEnd(match[open], open));
      i = open;
      continue;
    }
    const isAlias = t === 'type' && isName(i + 1) && /^[=<]$/.test(text(i + 2) ?? '');
    if (
      before !== '.' &&
      isName(i + 1) &&
      (isAlias ||
        t === 'class' ||
        (/^(?:interface|enum|namespace)$/.test(t) && /^(?:[{<]|extends)$/.test(text(i + 2) ?? '')))
    ) {
      const supers: string[] = [];
      let k = i + 2;
      for (
        let listing = isAlias, nested = 0;
        k < tokens.length && text(k) !== '{' && text(k) !== ';' && text(k) !== '(';
        k++
      ) {
        if (text(k) === '<') nested++;
        else if (text(k) === '>') nested--;
        else if (text(k) === 'extends' || text(k) === 'implements') listing = !nested;
        else if (
          isAlias &&
          tokens[k].l > tokens[k - 1].l &&
          !/^[=|&]$/.test(text(k - 1) ?? '') &&
          !/^[=|&]$/.test(text(k) ?? '')
        )
          break;
        else if (listing && !nested && isName(k)) supers.push(tokens[k].t);
      }
      if (text(k) === '{') bodies.set(k, { name: tokens[i + 1].t, isType: t !== 'class' });
      const show: TokenRange = [lead(i, scriptLead), isAlias ? lineEnd(i) : upTo(k)];
      add(++i, 'type', { supers, show });
      continue;
    }
    if (/^(?:const|let|var)$/.test(t) && after !== 'enum' && before !== '.') {
      // In a loop head the declaration stops at the first semicolon, or with the head.
      let loop: number | undefined;
      if (text(parent[i]) === '(' && text(parent[i] - 1) === 'for') {
        for (loop = i; loop + 1 < Math.min(match[parent[i]], tokens.length) && text(loop + 1) !== ';';) loop++;
      }
      for (let k = i + 1; k < tokens.length;) {
        const names: number[] = [];
        const whole = isName(k);
        const bound = bind(k, names);
        const end = skipType(bound);
        let type = whole ? annotation(bound) : undefined;
        let callable: true | undefined;
        let body: TokenRange | undefined;
        if (whole && text(end) === '=') {
          if (text(end + 1) === 'new') type = text(end + 2);
          if (text(end + 1) === '{') bodies.set(end + 1, { name: tokens[names[0]].t, isObject: true });
          // `const save = async (item) => ...` is a function in all but keyword.
          const value = text(end + 1) === 'async' ? end + 2 : end + 1;
          // Where an arrow function's parameters end: `(a, b)` or a lone `a`.
          const arrow =
            text(value) === '(' && isArrow(value)
              ? match[value]
              : isName(value) && text(value + 1) === '=>'
                ? value
                : undefined;
          callable = text(value) === 'function' || arrow !== undefined || undefined;
          if (arrow !== undefined) body = bodyOf(names[0], arrow);
        }
        // With no type written, the value on the rest of the line is the next best thing.
        const show: TokenRange = [lead(i, scriptLead), text(bound) === ':' ? upTo(end) : (loop ?? lineEnd(end))];
        for (const name of names) addVariable(name, i, { type, show, callable, body });
        if (text(end) !== ',') break;
        k = end + 1;
      }
      continue;
    }
    if (after === '=>' && !scriptKeywords.has(t)) {
      add(i, 'local', { from: i, to: bodyEnd(i, i) });
      continue;
    }

    // What is left are members: of a class, a type, or an object.
    const body = bodies.get(parent[i]);
    const starts =
      before === undefined || /^[{;,}*#]$/.test(before) || scriptModifiers.has(before) || tokens[i - 1].l < tokens[i].l;
    if (
      !starts ||
      before === '.' ||
      before === '?.' ||
      /^(?:if|for|while|switch|catch|return|else|do|await|super)$/.test(t)
    )
      continue;
    const open = skipGenerics(i + 1);
    if (text(open) === '(') {
      const ends = text(match[open] + 1);
      const hasBody = ends === '{' || (ends === ':' && text(parent[i]) !== '(' && !isArrow(open));
      if (body && !body.isObject ? true : hasBody && (parent[i] < 0 || text(parent[i]) === '{')) {
        add(i, 'method', {
          owner: body?.name,
          type: annotation(match[open] + 1),
          show: [lead(i, scriptLead), upTo(afterHead(match[open]))],
          body: bodyOf(i, match[open]),
        });
        if (ends === '{' || ends === ':') parameters(open, bodyEnd(match[open], open));
      }
    } else if (body && (body.isObject ? after === ':' : /^[:?!=;,}]$/.test(after ?? ';'))) {
      // Keys of nameless objects are left out: nothing says which `value.title` means them.
      add(i, 'field', {
        owner: body.name,
        type: body.isObject ? undefined : annotation(after === ':' ? i + 1 : i + 2),
      });
    }
  }
}

/**
 * `t` is the text, `k` the kind ('n' name, 's' string, 'p' anything else), `l` the line and `c`
 * the column. A string has its text without the quotes, or none at all when it spans lines.
 */
export interface Token {
  t: string;
  k: 'n' | 's' | 'p';
  l: number;
  c: number;
}

/** Brackets paired up, and for each token the bracket around it. */
export interface Pairs {
  match: number[];
  parent: number[];
}

// Comments are dropped. A stretch of diff can start or stop in the middle of anything.
// `raw` is Go, whose backticks hold plain text over any number of lines.
export function tokenize(texts: readonly string[], script: boolean, raw: boolean): Token[] {
  const tokens: Token[] = [];
  const next = /\s+|\/\/|\/\*|"""|(["'])(?:\\.|(?!\1).)*\1?|`|[A-Za-z_$][\w$]*|\d[\w.]*|=>|->|\.\.\.|\?\.(?!\d)|::|./y;
  const regex = /\/(?![*/>])(?:\\.|\[(?:\\.|[^\]\\])*\]|[^/\\[])+\/[a-z]*/y;
  let inside = '';
  let depth = 0;
  const templates: number[] = [];
  for (const text of texts) {
    const close = text.indexOf('*/');
    const open = text.indexOf('/*');
    if (close >= 0 && (open < 0 || close < open) && text.trimStart().startsWith('*')) inside = '*/';
    if (close >= 0 || open >= 0) break;
  }
  texts.forEach((text, l) => {
    let at = 0;
    const push = (t: string, k: Token['k']) => tokens.push({ t, k, l, c: at });
    while (at < text.length) {
      if (inside === '`') {
        const end = text.slice(at).search(raw ? /`/ : /`|\$\{/);
        if (end < 0) return;
        at += end;
        if (text[at] === '`') {
          inside = '';
          at++;
        } else {
          at++;
          push('{', 'p');
          at++;
          templates.push(depth);
          inside = '';
        }
        continue;
      }
      if (inside) {
        const end = text.indexOf(inside, at);
        if (end < 0) return;
        at = end + inside.length;
        inside = '';
        continue;
      }
      next.lastIndex = at;
      // The last alternative takes any character, so there is always a match.
      const [t] = next.exec(text)!;
      const previous = tokens.at(-1);
      if (t === '//' && text[at - 1] !== ':') return;
      if (t === '/*' || t === '"""' || (t === '`' && (script || raw))) {
        if (t !== '/*') push('', 's');
        inside = t === '/*' ? '*/' : t;
      } else if (script && t === '/' && (!previous || /^(?:[(,=:[!&|?;{}]|=>|return)$/.test(previous.t))) {
        regex.lastIndex = at;
        const literal = regex.exec(text)?.[0];
        push(literal ? '' : t, literal ? 's' : 'p');
        at += (literal ?? t).length;
        continue;
      } else if (/^["']/.test(t)) {
        // An apostrophe inside a word is JSX text, as in "Don't".
        if (script && /\w/.test(text[at - 1] ?? '')) {
          at++;
          continue;
        }
        push(t.slice(1, -1), 's');
      } else if (/^[A-Za-z_$]/.test(t)) push(t, 'n');
      else if (t === '}' && templates.length && depth === templates.at(-1)) {
        push(t, 'p');
        templates.pop();
        inside = '`';
      } else if (t.trim()) {
        if (t === '{') depth++;
        if (t === '}') depth--;
        push(t, 'p');
      }
      at += t.length;
    }
  });
  return tokens;
}

const closes: Record<string, string | undefined> = { ')': '(', ']': '[', '}': '{' };

// For each token: `match` pairs brackets both ways (openers cut off by the hunk point past the
// end, closers whose opener is above the hunk are -1) and `parent` is the bracket around it.
export function pairUp(tokens: readonly Token[]): Pairs {
  const match = new Array<number>(tokens.length).fill(-1);
  const parent = new Array<number>(tokens.length).fill(-1);
  const open: number[] = [];
  tokens.forEach(({ t, k }, i) => {
    if (k === 'p' && closes[t]) {
      let from = open.length - 1;
      while (from >= 0 && tokens[open[from]].t !== closes[t]) from--;
      if (from >= 0) {
        match[i] = open[from];
        for (const opener of open.splice(from)) match[opener] = i;
      }
      parent[i] = open.at(-1) ?? -1;
      return;
    }
    parent[i] = open.at(-1) ?? -1;
    if (k === 'p' && (t === '(' || t === '[' || t === '{')) {
      match[i] = tokens.length;
      open.push(i);
    }
  });
  return { match, parent };
}

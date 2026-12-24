import { definedIn } from './patterns';
import type { Reader } from './reader';

// A line that starts with `func` and a name declares a function: `func Run(`, or
// `func (s *Server) Run(` on the type in the brackets. A capital exports it. `ends` is the
// bracket that closes what it takes: what it returns comes after. Every other line is put to
// the patterns of the languages that are not read.
export function readGo(reader: Reader): void {
  const { texts, tokens, match, text, isName, add, upTo } = reader;
  const first = new Map<number, number>();
  tokens.forEach((token, i) => {
    if (!first.has(token.l)) first.set(token.l, i);
  });
  const declared = new Set<number>();
  for (const i of first.values()) {
    if (text(i) === 'package' && isName(i + 1) && tokens[i + 1].l === tokens[i].l) {
      add(i + 1, 'package');
      declared.add(tokens[i].l);
      continue;
    }
    if (text(i) !== 'func') continue;
    let name = i + 1;
    let owner: string | undefined;
    if (text(name) === '(') {
      const close = match[name];
      for (let k = name + 1; k < close && text(k) !== '['; k++) if (isName(k)) owner = text(k);
      name = close + 1;
    }
    // `func(n int) func(int) int {` is a value, with nothing named.
    if (!isName(name) || text(name) === 'func') continue;
    const open = text(name + 1) === '[' ? match[name + 1] + 1 : name + 1;
    if (text(open) !== '(') continue;
    const close = match[open];
    // Past what it returns, to the brace of its body or to the end of the line.
    let k = close + 1;
    let brace = -1;
    while (k < tokens.length && tokens[k].l === tokens[k - 1].l) {
      const t = text(k) ?? '';
      if (t === '{' && !/^(?:interface|struct)$/.test(text(k - 1) ?? '')) {
        brace = k;
        break;
      }
      k = /^[([{]$/.test(t) ? match[k] + 1 : k + 1;
    }
    add(name, 'method', {
      owner,
      access: /^[A-Z]/.test(tokens[name].t) ? 'public' : 'private',
      show: [i, upTo(k)],
      ends: close < tokens.length ? close : undefined,
      body: brace < 0 ? undefined : [name, match[brace]],
    });
    declared.add(tokens[i].l);
  }
  texts.forEach((code, l) => {
    const start = first.get(l);
    if (start === undefined || declared.has(l)) return;
    const defined = definedIn(code);
    if (!defined) return;
    for (let k = start; k < tokens.length && tokens[k].l === l; k++) {
      if (isName(k) && text(k) === defined.name) {
        add(k, 'global', { callable: true, strong: defined.strong });
        break;
      }
    }
  });
}

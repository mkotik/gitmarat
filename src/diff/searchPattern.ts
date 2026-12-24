/** What is typed in a search box, and its three switches. */
export interface Search {
  text: string;
  matchCase: boolean;
  wholeWord: boolean;
  regex: boolean;
}

function escapeRegex(text: string): string {
  return text.replace(/[\\^$.*+?()[\]{}|]/g, '\\$&');
}

/** The pattern a search asks for, or null when it is not a valid regular expression. */
export function patternFor({ text, matchCase, wholeWord, regex }: Search): RegExp | null {
  let source = regex ? text : escapeRegex(text);
  if (wholeWord) source = `(?<!\\w)(?:${source})(?!\\w)`;
  try {
    return new RegExp(source, matchCase ? 'g' : 'gi');
  } catch {
    return null;
  }
}

/** The matches of a pattern in a text, without the empty ones an expression like `a*` gives. */
export function matchesIn(text: string, pattern: RegExp): RegExpExecArray[] {
  const found: RegExpExecArray[] = [];
  for (const match of text.matchAll(pattern)) if (match[0]) found.push(match);
  return found;
}

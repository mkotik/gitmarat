/** Words to look a token up in. A token the hunk does not have is none of them. */
export type Words = ReadonlySet<string | undefined>;

const set = (words: string): Words => new Set(words.split(' '));

export const javaTypes = set('class interface enum record');
export const javaModifiers = set(
  'public private protected static final abstract synchronized native default transient volatile strictfp sealed',
);
export const javaKeywords: Words = new Set([
  ...javaModifiers,
  ...set(
    'return new throw else case instanceof package import extends implements throws permits if for while do switch try catch finally assert break continue this super class interface enum yield null true false',
  ),
]);
export const scriptModifiers = set('public private protected static readonly async get set abstract override declare');
export const scriptLead: Words = new Set([...scriptModifiers, 'export', 'default']);
export const scriptKeywords = set(
  'return new throw else case typeof instanceof in of void delete await yield if for while do switch try catch finally break continue this super function class import export from const let var null true false undefined default extends',
);

/** The languages read token by token. `''` is every other one. */
export type Family = 'java' | 'script' | '';

export function familyOf(path: string): Family {
  if (path.endsWith('.java')) return 'java';
  return /\.[cm]?[jt]sx?$/.test(path) ? 'script' : '';
}

export const isGo = (path: string): boolean => path.endsWith('.go');

export const baseName = (path: string): string => path.slice(path.lastIndexOf('/') + 1).replace(/\..*$/, '');

/** A name a line declares. `strong` says a declaring keyword stands in front of it. */
export interface LineDefinition {
  name: string;
  strong: boolean;
}

// Other languages. A line that declares a name: `func (s *Server) Run(`, `pub async fn go`.
const declaration =
  /^\s*(?:(?:export|default|async|declare|abstract|static|public|private|protected|final|const|pub(?:\([^)]*\))?)\s+)*(?:func|function\*?|def|fn|fun|class|interface|type|struct|enum|trait|const|let|var|module|namespace)\s+(?:\([^)]*\)\s*)?([A-Za-z_$][\w$]*)/;
// A line that opens a block after `name(...)`: methods, and C-style functions with a return type.
const blockHeader = /^\s*(?:[\w$<>[\],.*&:?]+\s+)*([A-Za-z_$][\w$]*)\s*\([^)]*\)[^;=]*\{\s*$/;
const notAName =
  /^(?:if|for|while|switch|catch|with|return|else|do|try|go|defer|case|match|new|throw|await|yield|select|function|func|fn|def)$/;

// A block header is a weaker sign than a declaring keyword, since `retry(3, func() {` has the
// same shape as a method.
export function definedIn(code: string): LineDefinition | null {
  if (code.length > 400) return null;
  const declared = declaration.exec(code);
  if (declared) return { name: declared[1], strong: true };
  if (!code.trimEnd().endsWith('{')) return null;
  const header = blockHeader.exec(code);
  if (!header || notAName.test(header[1]) || notAName.test(code.trimStart().split(/\W/)[0])) return null;
  return { name: header[1], strong: false };
}

/** Whether the name at `column` is declared as a function rather than a type or a variable. */
export function declaresFunction(code: string, column: number): boolean {
  if (/\b(?:func|function\*?|def|fn|fun)\s+(?:\([^)]*\)\s*)?$/.test(code.slice(0, column))) return true;
  return definedIn(code)?.strong === false;
}

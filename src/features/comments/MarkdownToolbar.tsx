import {
  BoldIcon,
  CodeIcon,
  FileDiffIcon,
  ItalicIcon,
  LinkIcon,
  ListUnorderedIcon,
  QuoteIcon,
  type Icon,
} from '@primer/octicons-react';
import type { RefObject } from 'react';

interface Format {
  label: string;
  icon: Icon;
  /** What the selected text turns into. */
  apply: (selected: string) => string;
}

const formats: Format[] = [
  { label: 'Bold', icon: BoldIcon, apply: selected => `**${selected}**` },
  { label: 'Italic', icon: ItalicIcon, apply: selected => `_${selected}_` },
  { label: 'Quote', icon: QuoteIcon, apply: selected => selected.replace(/^/gm, '> ') },
  {
    label: 'Code',
    icon: CodeIcon,
    apply: selected => (selected.includes('\n') ? `\`\`\`\n${selected}\n\`\`\`` : `\`${selected}\``),
  },
  { label: 'Link', icon: LinkIcon, apply: selected => `[${selected}](url)` },
  { label: 'List', icon: ListUnorderedIcon, apply: selected => selected.replace(/^/gm, '- ') },
];

interface MarkdownToolbarProps {
  box: RefObject<HTMLTextAreaElement | null>;
  suggestionFor?: string;
}

/** The buttons over a comment box that put markdown around what is selected in it. */
export function MarkdownToolbar({ box, suggestionFor }: MarkdownToolbarProps) {
  /** Types the text over the selection, the way a person would, so that undo takes it back. */
  function insert(text: string): void {
    box.current!.focus({ preventScroll: true });
    document.execCommand('insertText', false, text);
  }

  function applyFormat({ apply }: Format): void {
    const { value, selectionStart, selectionEnd } = box.current!;
    const selected = value.slice(selectionStart, selectionEnd);
    const formatted = apply(selected);
    insert(formatted);
    // With nothing selected, the cursor goes between the marks.
    if (!selected) {
      const inside = selectionStart + Math.max(0, formatted.search(/(?<=^(?:\*\*|_|`|\[))|(?<= )$/));
      box.current!.setSelectionRange(inside, inside);
    }
  }

  return (
    <div className="markdown-toolbar">
      {suggestionFor !== undefined && (
        <button
          className="button icon"
          type="button"
          title="Suggest a change"
          aria-label="Suggest a change"
          onClick={() => insert(`\`\`\`suggestion\n${suggestionFor}\n\`\`\`\n`)}
        >
          <FileDiffIcon />
        </button>
      )}
      {formats.map(format => (
        <button
          key={format.label}
          className="button icon"
          type="button"
          title={format.label}
          aria-label={format.label}
          onClick={() => applyFormat(format)}
        >
          <format.icon />
        </button>
      ))}
    </div>
  );
}

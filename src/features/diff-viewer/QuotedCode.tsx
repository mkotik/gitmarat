import { getFiletypeFromFileName, getHighlighterIfLoaded, getSharedHighlighter } from '@pierre/diffs';
import { useEffect, useState } from 'react';
import type { QuotedText, TextRange } from '@/features/code-index/types';
import { themes } from './theme';

interface ColouredText {
  text: string;
  color?: string;
  marked: boolean;
}

/** Cuts coloured text wherever a mark starts or ends, so that each piece is either marked or not. */
function cutAtMarks(tokens: { content: string; color?: string }[], marks: readonly TextRange[]): ColouredText[] {
  const cuts = marks.flat().sort((one, two) => one - two);
  const pieces: ColouredText[] = [];
  let at = 0;
  for (const { content, color } of tokens) {
    const end = at + content.length;
    for (const cut of [...cuts.filter(cut => cut > at && cut < end), end]) {
      const start = at;
      const text = content.slice(start - (end - content.length), cut - (end - content.length));
      pieces.push({ text, color, marked: marks.some(([from, to]) => from <= start && start < to) });
      at = cut;
    }
  }
  return pieces;
}

interface QuotedCodeProps {
  code: QuotedText;
}

/**
 * A stretch of a line of the diff, shown somewhere else in the colours it has there. It says which
 * line and column it is from, so its names can be pointed at and followed like those in the diff.
 */
export function QuotedCode({ code: { path, side, line, from, text, marks = [] } }: QuotedCodeProps) {
  const lang = getFiletypeFromFileName(path);
  const theme = themes;
  const [loaded, setLoaded] = useState(() => getHighlighterIfLoaded({ theme, lang }));
  useEffect(() => {
    if (loaded) return;
    let current = true;
    void getSharedHighlighter({ themes: Object.values(themes), langs: [lang] }).then(
      highlighter => current && setLoaded(highlighter),
    );
    return () => {
      current = false;
    };
  }, [lang, loaded]);

  const tokens = loaded?.codeToTokens(text, { lang, themes }).tokens.flat() ?? [];
  const coloured = tokens.map(({ content, htmlStyle }) => ({
    content,
    color: htmlStyle && `light-dark(${htmlStyle.color}, ${htmlStyle['--shiki-dark']})`,
  }));
  return (
    <code data-path={path} data-side={side} data-line={line} data-from={from}>
      {cutAtMarks(loaded ? coloured : [{ content: text }], marks).map(({ text, color, marked }, at) => {
        const Tag = marked ? 'mark' : 'span';
        return (
          <Tag key={at} style={{ color }}>
            {text}
          </Tag>
        );
      })}
    </code>
  );
}

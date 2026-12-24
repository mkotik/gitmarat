import type { TextRange } from '@/features/code-index/types';

interface MarkedTextProps {
  text: string;
  marks: TextRange[];
}

/** A line of code without its colours, with what was found in it marked. */
export function MarkedText({ text, marks }: MarkedTextProps) {
  return (
    <code>
      {marks.map(([start, end], at) => [
        text.slice(marks[at - 1]?.[1] ?? 0, start),
        <mark key={start}>{text.slice(start, end)}</mark>,
      ])}
      {text.slice(marks.at(-1)?.[1] ?? 0)}
    </code>
  );
}

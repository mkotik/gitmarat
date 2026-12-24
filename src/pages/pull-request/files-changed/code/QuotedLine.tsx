import type { QuotedCode } from '@/diff/questions';

interface QuotedLineProps {
  code: QuotedCode;
}

/**
 * A stretch of a line of the diff, shown somewhere else. It says which line and column it is
 * from, so its names can be pointed at and followed like those in the diff.
 */
export function QuotedLine({ code }: QuotedLineProps) {
  return (
    <code
      className="quoted"
      data-line={code.line}
      data-from={code.from}
      dangerouslySetInnerHTML={{ __html: code.html }}
    />
  );
}

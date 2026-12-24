import { Fragment, useRef } from 'react';
import type { Diff } from '@/diff/openDiff';
import type { OutlinedFunction, QuotedCode } from '@/diff/questions';
import { goToLine } from '../../code/goTo';
import { hideCardSoon, showCardSoon } from '../../code/hoverCardStore';
import { QuotedLine } from '../../code/QuotedLine';
import { PlusMinusSign } from '../../components/PlusMinusSign';

interface FunctionRowProps {
  diff: Diff;
  file: number;
  shown: OutlinedFunction;
  /** It is the one being read. */
  active: boolean;
}

/**
 * A function: its name, what it gives back and how much of it changed, then what it takes. A click
 * goes to it, and resting on it brings up the card with its comment and its uses.
 */
export function FunctionRow({ diff, file, shown, active }: FunctionRowProps) {
  const { name, owner, line, declared, kind, takes, returns, additions, deletions } = shown;
  const root = useRef<HTMLButtonElement>(null);

  function rest(): void {
    if (!declared) hideCardSoon();
    else showCardSoon(diff, declared, () => ({ box: root.current!.getBoundingClientRect(), beside: true }));
  }

  return (
    <button
      ref={root}
      className="function-row"
      type="button"
      aria-current={active || undefined}
      onMouseEnter={rest}
      onMouseLeave={hideCardSoon}
      onClick={() => void goToLine(diff, file, line, 'top')}
    >
      <span className="function-row-main">
        <PlusMinusSign kind={kind} />
        <span className="function-row-name" title={owner ? `${owner}.${name}` : name}>
          {owner && <span className="muted">{owner}.</span>}
          <strong>{name}</strong>
        </span>
        {returns.length > 0 && (
          <span className="function-row-returns">
            → <QuotedLines codes={returns} />
          </span>
        )}
        <span className="function-row-changes">
          {additions > 0 && <span className="diffstat-added">+{additions}</span>}
          {deletions > 0 && <span className="diffstat-deleted">−{deletions}</span>}
        </span>
      </span>
      <span className="function-row-takes">
        <QuotedLines codes={takes} />
      </span>
    </button>
  );
}

interface QuotedLinesProps {
  codes: QuotedCode[];
}

/** Code that takes several lines, on one. */
function QuotedLines({ codes }: QuotedLinesProps) {
  return codes.map((code, at) => (
    <Fragment key={at}>
      {at > 0 && ' '}
      <QuotedLine code={code} />
    </Fragment>
  ));
}

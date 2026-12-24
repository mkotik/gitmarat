import { Fragment, useLayoutEffect, useRef } from 'react';
import { PlusMinusSign } from '@/components/PlusMinusSign';
import type { CodeUse, FileUses, TypeMembers } from '@/features/code-index/types';
import { goToFile, goToLine } from '@/features/diff-viewer/goTo';
import type { Diff } from '@/features/diff-viewer/openDiff';
import { QuotedCode } from '@/features/diff-viewer/QuotedCode';
import { hideCard, useHoverCard, useTestsShown, type ShownCard } from './hoverCardStore';
import './HoverCard.css';

interface HoverCardProps {
  diff: Diff;
}

/** What the name under the pointer is. `useCodePointer` and the functions pane bring it up. */
export function HoverCard({ diff }: HoverCardProps) {
  const shown = useHoverCard(state => state.shown);
  return (
    shown && (
      <Card
        key={`${shown.word.path} ${shown.word.side}${shown.word.line}:${shown.word.column}`}
        diff={diff}
        shown={shown}
      />
    )
  );
}

interface CardProps {
  diff: Diff;
  shown: ShownCard;
}

function Card({ diff, shown }: CardProps) {
  const { card, quoted, box, beside } = shown;
  const { path, word } = card.definition;
  const root = useRef<HTMLDivElement>(null);
  const testsShown = useTestsShown(state => state.testsShown);
  const inTests = card.uses.some(uses => uses.test);

  // Placed once it has its size: above the name when there is room, so the lines still to be read
  // stay in view.
  useLayoutEffect(() => {
    const { style, offsetHeight, offsetWidth } = root.current!;
    const above = box.top - offsetHeight - 4;
    const top = beside ? Math.min(box.top, innerHeight - offsetHeight - 8) : above >= 8 ? above : box.bottom + 4;
    const left = Math.min(beside ? box.right + 4 : box.left, innerWidth - offsetWidth - 8);
    style.top = `${Math.max(8, top)}px`;
    style.left = `${Math.max(8, left)}px`;
  }, [box, beside]);

  function goThere(): void {
    hideCard();
    if (word) goToLine(diff, word);
    else goToFile(diff, path);
  }

  return (
    <div ref={root} className="hover-card">
      {quoted && (
        <>
          {card.quote.length > 0 && (
            <pre>
              {card.quote.map(code => (
                <QuotedCode key={code.line} code={code} />
              ))}
              {card.cut && '…'}
            </pre>
          )}
          <button className="hover-card-where" type="button" title="Go there" onClick={goThere}>
            {word ? `${path}:${word.line}` : path}
          </button>
          {card.comment && <p className="hover-card-comment">{card.comment}</p>}
        </>
      )}
      {card.type && <Members type={card.type} />}
      {card.useCount > 0 ? (
        <section className="hover-card-uses">
          <p>
            Used on {card.useCount} {card.useCount === 1 ? 'line' : 'lines'} of this pull request
            {inTests && (
              <button
                className="button"
                type="button"
                onClick={() => useTestsShown.setState({ testsShown: !testsShown })}
              >
                {testsShown ? 'Hide tests' : 'Show tests'}
              </button>
            )}
          </p>
          {card.uses.map(
            uses => (testsShown || !uses.test) && <UsesInFile key={uses.path} diff={diff} inFile={uses} />,
          )}
          {card.useCount > card.uses.reduce((count, { uses }) => count + uses.length, 0) && <p>and more</p>}
        </section>
      ) : (
        word && quoted && <p className="hover-card-uses">Nothing else in this pull request uses it.</p>
      )}
    </div>
  );
}

interface MembersProps {
  type: TypeMembers;
}

/** What a type is made of, a member to a row. */
function Members({ type }: MembersProps) {
  return (
    <div className="hover-card-members">
      {type.of && <p>{type.of}</p>}
      {type.members.map((codes, at) => (
        <div key={at}>
          {codes.map(code => (
            <Fragment key={code.line}>
              <QuotedCode code={code} />{' '}
            </Fragment>
          ))}
        </div>
      ))}
      {type.more > 0 && <p>and {type.more} more</p>}
      {!type.whole && <p>Only what this pull request shows of it.</p>}
    </div>
  );
}

interface UsesInFileProps {
  diff: Diff;
  inFile: FileUses;
}

function UsesInFile({ diff, inFile: { path, test, uses } }: UsesInFileProps) {
  return (
    <>
      <strong title={path}>
        {path.slice(path.lastIndexOf('/') + 1)}
        {test && <span className="label">test</span>}
      </strong>
      {uses.map(use => (
        <UseRow key={`${use.code.side}${use.code.line}`} diff={diff} use={use} />
      ))}
    </>
  );
}

interface UseRowProps {
  diff: Diff;
  use: CodeUse;
}

/** One use. A click goes to its line, and Cmd+click to where a name on it is defined. */
function UseRow({ diff, use }: UseRowProps) {
  return (
    <>
      {use.within && <p>in {use.within}</p>}
      <button
        className="hover-card-use"
        type="button"
        onClick={() => {
          hideCard();
          goToLine(diff, use.code);
        }}
      >
        <span className="muted">{use.code.line}</span>
        <PlusMinusSign kind={use.kind} />
        <QuotedCode code={use.code} />
      </button>
    </>
  );
}

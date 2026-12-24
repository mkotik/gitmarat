import type { DiffLineKind } from '@/diff/types';
import './PlusMinusSign.css';

interface PlusMinusSignProps {
  kind: DiffLineKind;
}

/** A green plus for a line that was added, a red minus for one that was deleted, else room for one. */
export function PlusMinusSign({ kind }: PlusMinusSignProps) {
  return (
    <span className="plus-minus" data-kind={kind}>
      {kind === 'add' ? '+' : kind === 'delete' ? '-' : ' '}
    </span>
  );
}

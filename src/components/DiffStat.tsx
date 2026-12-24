import './DiffStat.css';

const BLOCKS = 5;

/** How many of the five blocks are green and how many red. A change of five lines or fewer gets a block a line. */
function blocksFor(additions: number, deletions: number): string[] {
  const total = additions + deletions;
  let added = additions;
  let deleted = deletions;
  if (total > BLOCKS) {
    added = Math.round((additions / total) * BLOCKS);
    // A side that changed anything shows at least one block.
    if (additions > 0 && added === 0) added = 1;
    if (deletions > 0 && added === BLOCKS) added = BLOCKS - 1;
    deleted = BLOCKS - added;
  }
  return Array.from({ length: BLOCKS }, (_, at) => (at < added ? 'added' : at < added + deleted ? 'deleted' : 'none'));
}

interface DiffStatProps {
  additions: number;
  deletions: number;
}

/** "+2,937 −3,087" and GitHub's row of five green and red blocks. */
export function DiffStat({ additions, deletions }: DiffStatProps) {
  return (
    <span className="diffstat">
      <span className="diffstat-added">+{additions.toLocaleString('en-US')}</span>
      <span className="diffstat-deleted">−{deletions.toLocaleString('en-US')}</span>
      <span className="diffstat-blocks" aria-hidden="true">
        {blocksFor(additions, deletions).map((kind, at) => (
          <span key={at} data-kind={kind} />
        ))}
      </span>
    </span>
  );
}

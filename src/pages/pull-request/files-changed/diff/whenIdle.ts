/** About how many rows are put in the page in one idle moment. More would be felt as a stutter. */
const ROWS_A_TURN = 2_000;

interface Waiting {
  rows: number;
  run: () => void;
}

/** In the order they were added, which for files is the order on the page. */
const waiting = new Set<Waiting>();
let scheduled = false;

function schedule(): void {
  if (scheduled || waiting.size === 0) return;
  scheduled = true;
  // Safari has no requestIdleCallback. A short timer is close enough there.
  if (typeof requestIdleCallback === 'function') requestIdleCallback(takeTurn, { timeout: 1000 });
  else setTimeout(takeTurn, 50);
}

function takeTurn(): void {
  scheduled = false;
  let rowsLeft = ROWS_A_TURN;
  for (const entry of waiting) {
    waiting.delete(entry);
    entry.run();
    rowsLeft -= entry.rows;
    if (rowsLeft <= 0) break;
  }
  schedule();
}

/**
 * Runs `run` when the browser has a moment to spare. `rows` is how many rows of diff that will
 * draw, so that one moment is not handed more than it can take. Returns how to cancel.
 */
export function whenIdle(rows: number, run: () => void): () => void {
  const entry: Waiting = { rows, run };
  waiting.add(entry);
  schedule();
  return () => waiting.delete(entry);
}

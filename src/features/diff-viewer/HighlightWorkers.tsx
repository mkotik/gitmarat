import { WorkerPoolContextProvider } from '@pierre/diffs/react';
import type { ReactNode } from 'react';
import { themes } from './theme';

const poolOptions = {
  workerFactory: () => new Worker(new URL('@pierre/diffs/worker/worker.js', import.meta.url), { type: 'module' }),
  poolSize: 2,
};
const highlighterOptions = { theme: themes };

interface HighlightWorkersProps {
  children: ReactNode;
}

/** Has the diffs inside it coloured in workers. All of these on a page share the same two. */
export function HighlightWorkers({ children }: HighlightWorkersProps) {
  return (
    <WorkerPoolContextProvider poolOptions={poolOptions} highlighterOptions={highlighterOptions}>
      {children}
    </WorkerPoolContextProvider>
  );
}

import type { FileDiffMetadata } from '@pierre/diffs';
import { wrap, type Remote } from 'comlink';
import type { CodeIndex } from './CodeIndex';
import type { CodeIndexWorker } from './codeIndex.worker';

let worker: Remote<CodeIndexWorker> | undefined;

/**
 * Hands the files of a diff to a worker that answers questions about their code:
 * `await index.definition(word)`. Comlink carries the calls across, and lets go of the diff there
 * once nothing here holds on to its index.
 */
export async function openCodeIndex(files: FileDiffMetadata[]): Promise<Remote<CodeIndex>> {
  worker ??= wrap<CodeIndexWorker>(new Worker(new URL('./codeIndex.worker.ts', import.meta.url), { type: 'module' }));
  return worker.open(files);
}

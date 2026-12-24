import type { FileDiffMetadata } from '@pierre/diffs';
import { expose, proxy } from 'comlink';
import { CodeIndex } from './CodeIndex';

/** What the page can reach of this worker: a way to open the code of a diff. */
const codeIndexWorker = {
  open: (files: FileDiffMetadata[]) => proxy(new CodeIndex(files)),
};
export type CodeIndexWorker = typeof codeIndexWorker;

expose(codeIndexWorker);

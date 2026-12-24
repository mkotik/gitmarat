import type { QuestionKind, Questions } from '../questions';
import type { DiffFileSummary } from '../types';

/** One question about a diff. `question` is a number that the answer carries back. */
export type AskMessage = {
  [Kind in QuestionKind]: { type: 'ask'; id: number; question: number; kind: Kind; ask: Questions[Kind]['ask'] };
}[QuestionKind];

/** What the page tells the diff worker. `id` names one diff: several can be open at once. */
export type MessageToWorker =
  | { type: 'open'; id: number; text: string }
  /** Draw this file's rows next: it is on screen. */
  | { type: 'prioritize'; id: number; index: number }
  | AskMessage
  /** The page has let go of the diff. */
  | { type: 'close'; id: number };

/** What the diff worker tells the page: first the files of a diff, then each file's rows, and answers. */
export type MessageFromWorker =
  | { type: 'files'; id: number; files: DiffFileSummary[] }
  | { type: 'rows'; id: number; index: number; html: string }
  | { type: 'answer'; question: number; answer: unknown };

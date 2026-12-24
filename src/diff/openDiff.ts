import type { QuestionKind, Questions } from './questions';
import type { DiffFileSummary } from './types';
import type { AskMessage, MessageFromWorker, MessageToWorker } from './worker/messages';

/**
 * A diff the page can draw. Its files are known from the start. The rows of each file arrive
 * from the worker one file at a time, as markup ready to put in the page.
 */
export interface Diff {
  /** The diff as GitHub sent it. Two diffs with the same text are the same diff. */
  readonly text: string;
  readonly files: readonly DiffFileSummary[];
  /** The markup of a file's rows, or undefined until the worker has sent it. */
  rows(index: number): string | undefined;
  /** Calls `listener` when the rows of that file arrive. Returns how to stop. */
  subscribe(index: number, listener: () => void): () => void;
  /** Asks for a file's rows ahead of its turn, because it is on screen. */
  prioritize(index: number): void;
  /** Asks the worker something about the code. It answers once every file has its rows. */
  ask<Kind extends QuestionKind>(kind: Kind, ask: Questions[Kind]['ask']): Promise<Questions[Kind]['answer']>;
}

class WorkerDiff implements Diff {
  readonly text: string;
  readonly files: readonly DiffFileSummary[];
  private readonly id: number;
  private readonly rowsByFile: (string | undefined)[];
  private readonly listeners = new Map<number, Set<() => void>>();
  private missing: number;

  constructor(id: number, text: string, files: DiffFileSummary[]) {
    this.id = id;
    this.text = text;
    this.files = files;
    this.rowsByFile = new Array<string | undefined>(files.length);
    this.missing = files.length;
  }

  rows(index: number): string | undefined {
    return this.rowsByFile[index];
  }

  subscribe(index: number, listener: () => void): () => void {
    let listeners = this.listeners.get(index);
    if (!listeners) this.listeners.set(index, (listeners = new Set()));
    listeners.add(listener);
    return () => listeners.delete(listener);
  }

  prioritize(index: number): void {
    if (this.rowsByFile[index] === undefined) post({ type: 'prioritize', id: this.id, index });
  }

  ask<Kind extends QuestionKind>(kind: Kind, ask: Questions[Kind]['ask']): Promise<Questions[Kind]['answer']> {
    const question = ++lastQuestion;
    const { promise, resolve } = Promise.withResolvers<Questions[Kind]['answer']>();
    asked.set(question, resolve as (answer: unknown) => void);
    post({ type: 'ask', id: this.id, question, kind, ask } as AskMessage);
    return promise;
  }

  /** Takes a file's rows from the worker. True once every file has them. */
  receive(index: number, html: string): boolean {
    this.rowsByFile[index] = html;
    this.listeners.get(index)?.forEach(listener => listener());
    return --this.missing === 0;
  }
}

interface Opening {
  text: string;
  resolve: (diff: Diff) => void;
  reject: (reason: Error) => void;
}

let worker: Worker | undefined;
let lastId = 0;
/** Diffs sent to the worker whose list of files has not come back. */
const opening = new Map<number, Opening>();
/** Diffs still getting rows. A diff leaves once it has them all, so this holds on to nothing. */
const receiving = new Map<number, WorkerDiff>();
let lastQuestion = 0;
/** Questions the worker has not answered, by number. */
const asked = new Map<number, (answer: unknown) => void>();
/** The worker keeps the lines of a diff for as long as the page has the diff. */
const letGo = new FinalizationRegistry<number>(id => post({ type: 'close', id }));

/** Starts the worker, so it is loaded by the time there is a diff for it. */
export function startDiffWorker(): Worker {
  if (!worker) {
    worker = new Worker(new URL('./worker/diffWorker.ts', import.meta.url), { type: 'module' });
    worker.addEventListener('message', (event: MessageEvent<MessageFromWorker>) => receive(event.data));
    worker.addEventListener('error', event => {
      for (const { reject } of opening.values()) reject(new Error(event.message || 'The diff worker failed.'));
      opening.clear();
    });
  }
  return worker;
}

function post(message: MessageToWorker): void {
  startDiffWorker().postMessage(message);
}

function receive(message: MessageFromWorker): void {
  if (message.type === 'files') {
    const { text, resolve } = opening.get(message.id)!;
    opening.delete(message.id);
    const diff = new WorkerDiff(message.id, text, message.files);
    letGo.register(diff, message.id);
    if (message.files.length > 0) receiving.set(message.id, diff);
    resolve(diff);
  } else if (message.type === 'answer') {
    asked.get(message.question)!(message.answer);
    asked.delete(message.question);
  } else if (receiving.get(message.id)!.receive(message.index, message.html)) {
    receiving.delete(message.id);
  }
}

/** Hands the text of a diff to the worker. Resolves when its files are known. */
export function openDiff(text: string): Promise<Diff> {
  const id = ++lastId;
  const { promise, resolve, reject } = Promise.withResolvers<Diff>();
  opening.set(id, { text, resolve, reject });
  post({ type: 'open', id, text });
  return promise;
}

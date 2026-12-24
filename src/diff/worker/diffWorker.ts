import { highlightHunk, languageFor } from '../highlight';
import { parseDiff } from '../parseDiff';
import { digitsFor, emptyFileNoteHtml, hunkHeaderHtml, lineRowsHtml, rowsChunkHtml } from '../rowsHtml';
import type { DiffFile, DiffFileSummary } from '../types';
import { DiffCode } from './DiffCode';
import type { AskMessage, MessageFromWorker, MessageToWorker } from './messages';

/*
 * Everything slow about a diff happens here, off the page's thread: parsing it, highlighting it
 * and writing out the markup of its rows. The page gets the list of files at once and then one
 * string of rows for each file, the files on screen first. After that the diff stays here to
 * answer what the page asks about its code (questions.ts).
 */

interface OpenDiff {
  /** Files whose rows are still to be sent, in the order of the diff. */
  waiting: Set<number>;
  /** Files the page asked for ahead of their turn, the latest last. */
  urgent: number[];
  /** Questions that came before all rows were sent. Rows go first: they are what is on screen. */
  unanswered: AskMessage[];
  /** What answers questions, once all rows are sent. */
  code: DiffCode | null;
}

const open = new Map<number, OpenDiff>();

addEventListener('message', (event: MessageEvent<MessageToWorker>) => {
  const message = event.data;
  if (message.type === 'open') void openDiff(message.id, message.text);
  else if (message.type === 'prioritize') open.get(message.id)?.urgent.push(message.index);
  else if (message.type === 'close') open.delete(message.id);
  else answer(open.get(message.id)!, message);
});

function answer(diff: OpenDiff, message: AskMessage): void {
  if (diff.code) {
    const { question, kind, ask } = message;
    send({ type: 'answer', question, answer: diff.code.answer(kind, ask) });
  } else diff.unanswered.push(message);
}

function send(message: MessageFromWorker): void {
  postMessage(message);
}

/** How long rows are written before the worker looks for a `prioritize` message, in milliseconds. */
const SLICE = 8;

async function openDiff(id: number, text: string): Promise<void> {
  const files = parseDiff(text);
  const digits = files.map(file => digitsFor(file.hunks));
  const anchors = await Promise.all(files.map(file => anchorFor(file.path)));
  const diff: OpenDiff = { waiting: new Set(files.keys()), urgent: [], unanswered: [], code: null };
  open.set(id, diff);
  send({ type: 'files', id, files: files.map((file, index) => summaryOf(file, index, digits[index], anchors[index])) });

  // The number in the id of each file's first line: lines are counted through the whole diff.
  const firstIds: number[] = [];
  let lines = 0;
  for (const file of files) {
    firstIds.push(lines);
    for (const hunk of file.hunks) lines += hunk.lines.length;
  }

  let sliceStart = performance.now();
  while (diff.waiting.size > 0) {
    const index = nextFile(diff);
    send({ type: 'rows', id, index, html: fileRowsHtml(files[index], digits[index], firstIds[index]) });
    if (performance.now() - sliceStart > SLICE) {
      await nextTask();
      sliceStart = performance.now();
    }
  }
  diff.code = new DiffCode(files);
  for (const message of diff.unanswered.splice(0)) answer(diff, message);
}

function nextFile(diff: OpenDiff): number {
  let index = diff.urgent.pop();
  while (index !== undefined && !diff.waiting.has(index)) index = diff.urgent.pop();
  index ??= diff.waiting.values().next().value!;
  diff.waiting.delete(index);
  return index;
}

/** Lets messages that arrived meanwhile be handled. A timer would wait at least 4ms each time. */
function nextTask(): Promise<void> {
  const { promise, resolve } = Promise.withResolvers<void>();
  const channel = new MessageChannel();
  channel.port1.onmessage = () => resolve();
  channel.port2.postMessage(null);
  return promise;
}

/** Rows to a chunk. Small enough that a chunk lays out in a millisecond or two. */
const CHUNK_ROWS = 200;

function fileRowsHtml(file: DiffFile, digits: number, firstId: number): string {
  if (file.hunks.length === 0) return emptyFileNoteHtml(file);
  const language = languageFor(file.path);
  let html = '';
  let chunk = '';
  let chunkRows = 0;
  for (const hunk of file.hunks) {
    const markup = language ? highlightHunk(hunk, language) : undefined;
    chunk += hunkHeaderHtml(hunk);
    chunkRows++;
    for (let at = 0; at < hunk.lines.length;) {
      if (chunkRows >= CHUNK_ROWS) {
        html += rowsChunkHtml(chunk, chunkRows);
        chunk = '';
        chunkRows = 0;
      }
      const end = Math.min(hunk.lines.length, at + CHUNK_ROWS - chunkRows);
      chunk += lineRowsHtml(hunk.lines, digits, markup, at, end, firstId);
      chunkRows += end - at;
      at = end;
    }
    firstId += hunk.lines.length;
  }
  return html + rowsChunkHtml(chunk, chunkRows);
}

function summaryOf(file: DiffFile, index: number, digits: number, anchor: string): DiffFileSummary {
  let rowCount = file.hunks.length;
  for (const hunk of file.hunks) rowCount += hunk.lines.length;
  return {
    index,
    path: file.path,
    previousPath: file.previousPath,
    status: file.status,
    binary: file.binary,
    additions: file.additions,
    deletions: file.deletions,
    rowCount: Math.max(rowCount, 1),
    digits,
    anchor,
  };
}

const encoder = new TextEncoder();

/** GitHub's fragment for a file: `diff-` and the SHA-256 of its path. */
async function anchorFor(path: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(path));
  let hex = '';
  for (const byte of new Uint8Array(digest)) hex += byte.toString(16).padStart(2, '0');
  return `diff-${hex}`;
}

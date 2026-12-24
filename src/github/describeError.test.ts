import { expect, test } from 'bun:test';
import { github } from './client';
import { describeError } from './describeError';

/** What `describeError` makes of GitHub answering like this. */
async function problemAfter(status: number, body: unknown, headers: Record<string, string> = {}) {
  const fetch = async () => Response.json(body, { status, headers });
  return github.request('GET /user', { request: { fetch } }).then(() => null, describeError);
}

test('a refusal comes with every reason GitHub gives', async () => {
  const body = { message: 'Validation Failed', errors: [{ message: 'line must be part of the diff' }, 'too old'] };
  expect(await problemAfter(422, body)).toEqual({
    status: 422,
    message: 'Validation Failed. line must be part of the diff. too old',
    limitResetsAt: null,
  });
});

test('running out of requests says when they come back, and being forbidden does not', async () => {
  const headers = { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': '1798140000' };
  expect((await problemAfter(403, { message: 'API rate limit exceeded' }, headers))?.limitResetsAt).toEqual(
    new Date(1798140000 * 1000),
  );
  expect((await problemAfter(403, { message: 'Forbidden' }))?.limitResetsAt).toBeNull();
});

test('no answer at all has no status', async () => {
  const fetch = () => Promise.reject(new TypeError('Load failed'));
  const problem = await github.request('GET /user', { request: { fetch } }).then(() => null, describeError);
  expect(problem).toMatchObject({ status: null, message: 'Load failed' });
});

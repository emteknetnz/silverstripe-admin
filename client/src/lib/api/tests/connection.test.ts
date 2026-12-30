import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { readFixture } from '../../../contract/tests/readFixture';
import type { ApiRecord, ApiRoot } from '../../../contract/types';
import { RECORDS, ROOT, addressOf } from '../../../esm/tests/shellHarness';
import { apiCallFinished, inFlight } from '../../probe';
import { ApiError, callApi, configureApi } from '../api';
import { setSudoHandler } from '../sudo';

const MSG = 'The server could not be reached. Try again.';

const fetchMock = vi.fn<typeof fetch>();

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

type Envelope = { status: string; errors: Record<string, unknown>[] };

const VALIDATION = readFixture<Envelope>('error.validation');
const PATCHED = readFixture<ApiRecord>('record.fields-record-patched');

const envelope = (code: string, value: string): Envelope => ({
  ...VALIDATION,
  errors: [{ ...VALIDATION.errors[0], code, value }],
});

const rootBody: ApiRoot = { ...ROOT, csrfToken: 'tok-2' };
const RECORDS_URL = addressOf(RECORDS);
const RECORD_URL = `${RECORDS_URL}/${PATCHED.ID}`;

const unreachable = () => Promise.reject(new TypeError('Failed to fetch'));

const drain = () => {
  while (inFlight() > 0) {
    apiCallFinished();
  }
};

beforeEach(() => {
  drain();
  configureApi({ apiUrl: '/admin/api', csrfToken: 'tok-1', baseUrl: '/' });
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  setSudoHandler(null);
  vi.unstubAllGlobals();
  drain();
});

const catchError = (call: Promise<unknown>): Promise<unknown> =>
  call.then(
    () => undefined,
    (caught: unknown) => caught,
  );

const expectConnectionError = (error: unknown) => {
  expect(error).toBeInstanceOf(ApiError);
  expect(error).toMatchObject({ status: 0, code: 'connection_failed', message: MSG });
  const errors = error instanceof ApiError ? error.errors : [];
  expect(errors).toHaveLength(1);
  expect(errors[0]).toMatchObject({ code: 'connection_failed', value: MSG });
  expect(errors[0]?.field).toBeUndefined();
  expect(inFlight()).toBe(0);
};

test.each([
  { name: 'a read', method: 'GET', body: undefined },
  { name: 'a write', method: 'PATCH', body: { Stock: 5 } },
])('$name that cannot reach the server rejects with the connection error', async (row) => {
  fetchMock.mockImplementation(unreachable);
  const error = await catchError(
    callApi(row.method, RECORD_URL, row.body === undefined ? undefined : { body: row.body }),
  );
  expectConnectionError(error);
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

test.each([
  { name: 'the retry after a token refresh', refreshed: true, calls: 3 },
  { name: 'the token refresh itself', refreshed: false, calls: 2 },
])('$name that cannot reach the server rejects with the connection error', async (row) => {
  fetchMock.mockResolvedValueOnce(json(403, envelope('invalid_csrf_token', 'Bad token')));
  if (row.refreshed) {
    fetchMock.mockResolvedValueOnce(json(200, rootBody));
  }
  fetchMock.mockImplementation(unreachable);
  const error = await catchError(callApi('PATCH', RECORD_URL, { body: { Stock: 5 } }));
  expectConnectionError(error);
  expect(fetchMock).toHaveBeenCalledTimes(row.calls);
  expect(fetchMock.mock.calls[1]?.[0]).toBe('/admin/api');
});

test('the request sent again after the sudo dialog rejects with the connection error', async () => {
  setSudoHandler(() => Promise.resolve(true));
  fetchMock.mockResolvedValueOnce(json(403, envelope('sudo_required', 'Sudo mode is required')));
  fetchMock.mockImplementation(unreachable);
  const error = await catchError(callApi('DELETE', RECORD_URL));
  expectConnectionError(error);
  expect(fetchMock).toHaveBeenCalledTimes(2);
});

test('a call after a failed connection works', async () => {
  fetchMock.mockImplementationOnce(unreachable);
  fetchMock.mockResolvedValueOnce(json(200, PATCHED));
  const send = () => callApi('PATCH', RECORD_URL, { body: { Stock: 5 } });
  expectConnectionError(await catchError(send()));
  await expect(send()).resolves.toEqual(PATCHED);
  expect(fetchMock).toHaveBeenCalledTimes(2);
});

test.each([
  { name: 'an AbortError', reason: new DOMException('Aborted', 'AbortError') },
  { name: 'a custom reason', reason: new Error('left') },
])('a request aborted with $name rejects with that reason', async ({ reason }) => {
  fetchMock.mockImplementation(
    (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        const signal = init?.signal;
        signal?.addEventListener('abort', () => {
          // eslint-disable-next-line @typescript-eslint/prefer-promise-reject-errors -- as `fetch` does, with the reason as it is
          reject(signal.reason);
        });
      }),
  );
  const controller = new AbortController();
  const pending = catchError(callApi('GET', RECORDS_URL, { signal: controller.signal }));
  controller.abort(reason);
  const error = await pending;
  expect(error).toBe(reason);
  expect(error).not.toBeInstanceOf(ApiError);
  expect(inFlight()).toBe(0);
});

test('an answer of the server keeps its own message', async () => {
  fetchMock.mockResolvedValueOnce(json(422, VALIDATION));
  const error = await catchError(callApi('POST', RECORDS_URL, { body: {} }));
  expect(error).toBeInstanceOf(ApiError);
  expect(error).toMatchObject({
    status: 422,
    errors: VALIDATION.errors,
    message: VALIDATION.errors[0]?.value,
  });
});

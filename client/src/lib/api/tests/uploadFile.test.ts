import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { readFixture } from '../../../contract/tests/readFixture';
import type { ApiRecord, ErrorItem } from '../../../contract/types';
import { apiCallFinished, inFlight } from '../../probe';
import { ApiError, configureApi } from '../api';
import { uploadFile } from '../uploadFile';

const ADDRESS =
  '/admin/api/assets/files?context%5Brecord%5D=admin%2Ffields-records%2F1&context%5Brelation%5D=Image';
const CREATED = readFixture<ApiRecord>('record.fields-record-created');
const VALIDATION = readFixture<{ errors: ErrorItem[] }>('error.validation');

const fetchMock = vi.fn<typeof fetch>();

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

const file = new File(['abc'], 'photo one.png', { type: 'image/png' });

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
  vi.unstubAllGlobals();
  drain();
});

const catchError = (call: Promise<unknown>): Promise<unknown> =>
  call.then(
    () => undefined,
    (caught: unknown) => caught,
  );

test('uploadFile sends the file as the part file and answers the record', async () => {
  fetchMock.mockResolvedValueOnce(json(201, CREATED));
  await expect(uploadFile(ADDRESS, file)).resolves.toEqual(CREATED);
  expect(fetchMock).toHaveBeenCalledTimes(1);
  const [url, init] = fetchMock.mock.calls[0];
  expect(url).toBe(ADDRESS);
  expect(init?.method).toBe('POST');
  const body = init?.body;
  if (!(body instanceof FormData)) {
    throw new Error('The body is no form body');
  }
  expect([...body.keys()]).toEqual(['file']);
  const part = body.get('file');
  expect(part).toBeInstanceOf(File);
  expect(part).toMatchObject({ name: 'photo one.png', type: 'image/png', size: 3 });
  const headers = new Headers(init?.headers);
  expect(headers.get('X-SecurityID')).toBe('tok-1');
  expect(headers.has('Content-Type')).toBe(false);
});

test('a refused upload rejects with the errors of the server, and a second one works', async () => {
  fetchMock.mockResolvedValueOnce(json(422, VALIDATION));
  fetchMock.mockResolvedValueOnce(json(201, CREATED));
  const error = await catchError(uploadFile(ADDRESS, file));
  expect(error).toBeInstanceOf(ApiError);
  expect(error).toMatchObject({
    status: 422,
    errors: VALIDATION.errors,
    message: VALIDATION.errors[0]?.value,
  });
  await expect(uploadFile(ADDRESS, file)).resolves.toEqual(CREATED);
  expect(fetchMock).toHaveBeenCalledTimes(2);
});

test('an upload that cannot reach the server rejects with the connection error', async () => {
  fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));
  const error = await catchError(uploadFile(ADDRESS, file));
  expect(error).toBeInstanceOf(ApiError);
  expect(error).toMatchObject({ status: 0, code: 'connection_failed' });
});

test('a cancelled upload rejects with the reason of the signal', async () => {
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
  const reason = new DOMException('Aborted', 'AbortError');
  const pending = catchError(uploadFile(ADDRESS, file, { signal: controller.signal }));
  controller.abort(reason);
  const error = await pending;
  expect(error).toBe(reason);
  expect(error).not.toBeInstanceOf(ApiError);
  expect(inFlight()).toBe(0);
});

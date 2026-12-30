/* eslint-disable max-lines -- one file covers the whole client, with its sudo tests beside the other error answers */
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { readFixture } from '../../../contract/tests/readFixture';
import type { ApiRecord, ApiRoot, ErrorItem, PagedList } from '../../../contract/types';
import { FIELDS, RECORDS, ROOT, addressOf } from '../../../esm/tests/shellHarness';
import { apiCallFinished, inFlight } from '../../probe';
import { ApiError, callApi, configureApi } from '../api';
import { setSudoHandler } from '../sudo';

const fetchMock = vi.fn<typeof fetch>();

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

const noContent = () => new Response(null, { status: 204 });

type Envelope = { status: string; errors: Record<string, unknown>[] };

const VALIDATION = readFixture<Envelope>('error.validation');
const CONFLICT = readFixture<Envelope>('error.edit-conflict');
const LIST = readFixture<PagedList>('paged-list.fields-records');
const CREATED = readFixture<ApiRecord>('record.fields-record-created');
const PATCHED = readFixture<ApiRecord>('record.fields-record-patched');

// Only two errors are recorded, so a test of another code takes the recorded body and sets its code
const envelope = (code: string, value: string): Envelope => ({
  ...VALIDATION,
  errors: [{ ...VALIDATION.errors[0], code, value }],
});

const rootBody: ApiRoot = { ...ROOT, csrfToken: 'tok-2' };
const RECORDS_URL = addressOf(RECORDS);
const RECORD_URL = `${RECORDS_URL}/${PATCHED.ID}`;

const initOf = (call: number): RequestInit => {
  const init = fetchMock.mock.calls[call]?.[1];
  if (!init) {
    throw new Error(`fetch call ${call} had no init`);
  }
  return init;
};

const headersOf = (call: number) => new Headers(initOf(call).headers);

const urlOf = (call: number) => fetchMock.mock.calls[call]?.[0];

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
  vi.restoreAllMocks();
  drain();
});

test('ApiError carries status, errors, code and message from the first item', () => {
  const errors: ErrorItem[] = [
    {
      type: 'error',
      code: 'validation_failed',
      value: 'Title is required',
      field: 'Title',
      id: 0,
    },
    {
      type: 'error',
      code: 'value_not_allowed',
      value: 'Second',
      field: 'Stock',
      id: 0,
    },
  ];
  const error = new ApiError(422, errors);
  expect(error).toBeInstanceOf(ApiError);
  expect(error).toBeInstanceOf(Error);
  expect(error.status).toBe(422);
  expect(error.errors).toEqual(errors);
  expect(error.code).toBe('validation_failed');
  expect(error.message).toBe('Title is required');
});

test('ApiError with no items has no code and an empty message', () => {
  const error = new ApiError(500, []);
  expect(error.status).toBe(500);
  expect(error.errors).toEqual([]);
  expect(error.code).toBeUndefined();
  expect(error.message).toBe('');
});

test('a GET sends the common headers, no token and no body, and resolves the JSON', async () => {
  fetchMock.mockResolvedValueOnce(json(200, LIST));
  const result = await callApi('GET', RECORDS_URL);
  expect(result).toEqual(LIST);
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(urlOf(0)).toBe(RECORDS_URL);
  expect(initOf(0).method).toBe('GET');
  expect(initOf(0).credentials).toBe('same-origin');
  expect(headersOf(0).get('Accept')).toBe('application/json');
  expect(headersOf(0).get('X-Request-Id')).toMatch(/^[0-9a-f]{16}$/);
  expect(headersOf(0).get('X-SecurityID')).toBeNull();
  expect(initOf(0).body).toBeUndefined();
});

test('HEAD sends no token', async () => {
  fetchMock.mockResolvedValueOnce(noContent());
  const result = await callApi('HEAD', RECORDS_URL);
  expect(result).toBeNull();
  expect(headersOf(0).get('X-SecurityID')).toBeNull();
  expect(initOf(0).method).toBe('HEAD');
});

test.each([
  {
    method: 'POST',
    url: RECORDS_URL,
    body: { Title: 'Kettle', Stock: 2 },
    response: () => json(201, CREATED),
    expected: CREATED,
  },
  {
    method: 'PATCH',
    url: RECORD_URL,
    body: { Stock: 5 },
    response: () => json(200, PATCHED),
    expected: PATCHED,
  },
  {
    method: 'DELETE',
    url: RECORD_URL,
    body: undefined,
    response: noContent,
    expected: null,
  },
])(
  '$method sends the stored token and the JSON body',
  async ({ method, url, body, response, expected }) => {
    fetchMock.mockResolvedValueOnce(response());
    const result = await callApi(method, url, body === undefined ? undefined : { body });
    expect(result).toEqual(expected);
    expect(initOf(0).method).toBe(method);
    expect(initOf(0).credentials).toBe('same-origin');
    expect(headersOf(0).get('X-SecurityID')).toBe('tok-1');
    expect(headersOf(0).get('X-Request-Id')).toMatch(/^[0-9a-f]{16}$/);
    expect(headersOf(0).get('Accept')).toBe('application/json');
    if (body === undefined) {
      expect(initOf(0).body).toBeUndefined();
    } else {
      expect(initOf(0).body).toBe(JSON.stringify(body));
      expect(headersOf(0).get('Content-Type')).toBe('application/json');
    }
  },
);

test('configureApi replaces the token', async () => {
  configureApi({ apiUrl: '/admin/api', csrfToken: 'tok-other', baseUrl: '/' });
  fetchMock.mockResolvedValueOnce(noContent());
  await callApi('POST', '/admin/api/x', { body: {} });
  expect(headersOf(0).get('X-SecurityID')).toBe('tok-other');
});

const LIST_PATH = `${FIELDS.url}${RECORDS}/`;

const stubLocation = () =>
  vi.stubGlobal('location', {
    pathname: LIST_PATH,
    search: '?page=2&q=a b',
    href: `http://localhost:3000${LIST_PATH}?page=2&q=a%20b`,
  });

test('401 redirects to the login page with the back URL and rejects', async () => {
  stubLocation();
  fetchMock.mockResolvedValueOnce(json(401, envelope('unauthenticated', 'Not logged in')));
  const error: unknown = await callApi('GET', RECORDS_URL).catch((caught: unknown) => caught);
  expect(window.location.href).toBe(
    `/Security/login?BackURL=${encodeURIComponent(`${LIST_PATH}?page=2&q=a b`)}`,
  );
  expect(error).toBeInstanceOf(ApiError);
  expect(error).toMatchObject({ status: 401, code: 'unauthenticated' });
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

const queueCsrfRetry = () => {
  fetchMock
    .mockResolvedValueOnce(json(403, envelope('invalid_csrf_token', 'Bad token')))
    .mockResolvedValueOnce(json(200, rootBody))
    .mockResolvedValueOnce(json(200, PATCHED));
};

test('403 invalid_csrf_token refetches the root, stores the new token and resends once', async () => {
  queueCsrfRetry();
  fetchMock.mockResolvedValueOnce(noContent());
  const result = await callApi('PATCH', RECORD_URL, { body: { Stock: 1 } });
  await callApi('POST', RECORDS_URL, { body: { Title: 'B' } });
  expect(result).toEqual(PATCHED);
  expect(fetchMock).toHaveBeenCalledTimes(4);
  expect(urlOf(0)).toBe(RECORD_URL);
  expect(headersOf(0).get('X-SecurityID')).toBe('tok-1');
  expect(urlOf(1)).toBe('/admin/api');
  expect(initOf(1).method ?? 'GET').toBe('GET');
  expect(urlOf(2)).toBe(RECORD_URL);
  expect(initOf(2).method).toBe('PATCH');
  expect(initOf(2).body).toBe(JSON.stringify({ Stock: 1 }));
  expect(headersOf(2).get('X-SecurityID')).toBe('tok-2');
  expect(headersOf(3).get('X-SecurityID')).toBe('tok-2');
});

test('a second invalid_csrf_token throws, with no further retry', async () => {
  fetchMock
    .mockResolvedValueOnce(json(403, envelope('invalid_csrf_token', 'Bad token')))
    .mockResolvedValueOnce(json(200, rootBody))
    .mockResolvedValueOnce(json(403, envelope('invalid_csrf_token', 'Still bad')))
    .mockResolvedValue(json(500, envelope('server_error', 'should not be called')));
  const error: unknown = await callApi('POST', RECORDS_URL, {
    body: { Title: 'A' },
  }).catch((caught: unknown) => caught);
  expect(error).toBeInstanceOf(ApiError);
  expect(error).toMatchObject({
    status: 403,
    code: 'invalid_csrf_token',
    message: 'Still bad',
  });
  expect(fetchMock).toHaveBeenCalledTimes(3);
});

test('403 sudo_required throws without resending', async () => {
  setSudoHandler(null);
  fetchMock.mockResolvedValue(json(403, envelope('sudo_required', 'Sudo mode is required')));
  const error: unknown = await callApi('DELETE', RECORD_URL).catch((caught: unknown) => caught);
  expect(error).toBeInstanceOf(ApiError);
  expect(error).toMatchObject({ status: 403, code: 'sudo_required' });
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

test.each([
  {
    name: '403 forbidden',
    method: 'PATCH',
    status: 403,
    errors: envelope('forbidden', 'Not allowed').errors,
  },
  {
    name: '404 not_found',
    method: 'GET',
    status: 404,
    errors: envelope('not_found', 'Not found').errors,
  },
  { name: '412 edit_conflict', method: 'PATCH', status: 412, errors: CONFLICT.errors },
  {
    name: '422 with two items',
    method: 'POST',
    status: 422,
    errors: [...VALIDATION.errors, { ...VALIDATION.errors[0], field: 'Category' }],
  },
  {
    name: '500 server_error',
    method: 'GET',
    status: 500,
    errors: envelope('server_error', 'Server error').errors,
  },
])('$name throws its ApiError with the envelope items', async ({ method, status, errors }) => {
  fetchMock.mockResolvedValue(json(status, { status: 'error', errors }));
  const error: unknown = await callApi(
    method,
    RECORDS_URL,
    method === 'GET' ? undefined : { body: {} },
  ).catch((caught: unknown) => caught);
  expect(error).toBeInstanceOf(ApiError);
  expect(error).toMatchObject({
    status,
    code: errors[0]?.code,
    message: errors[0]?.value,
    errors,
  });
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

test('the probe counter rises during a call and falls back after success', async () => {
  let resolve: (response: Response) => void = () => {};
  fetchMock.mockReturnValueOnce(
    new Promise<Response>((done) => {
      resolve = done;
    }),
  );
  const pending = callApi('GET', '/admin/api/x');
  expect(inFlight()).toBe(1);
  resolve(json(200, {}));
  await pending;
  expect(inFlight()).toBe(0);
});

test('the probe counter falls back after an error response', async () => {
  fetchMock.mockResolvedValueOnce(json(422, envelope('validation_failed', 'x')));
  await callApi('GET', '/admin/api/x').catch(() => {});
  expect(inFlight()).toBe(0);
});

test('the probe counter falls back after a network failure', async () => {
  fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));
  const error: unknown = await callApi('GET', '/admin/api/x').catch((caught: unknown) => caught);
  expect(error).toBeInstanceOf(ApiError);
  expect(error).toMatchObject({ status: 0 });
  expect(inFlight()).toBe(0);
});

test('a 401 leaves the probe counter at 0', async () => {
  stubLocation();
  fetchMock.mockResolvedValueOnce(json(401, envelope('unauthenticated', 'Not logged in')));
  await callApi('GET', RECORDS_URL).catch(() => {});
  expect(inFlight()).toBe(0);
});

test('a CSRF retry leaves the probe counter at 0', async () => {
  queueCsrfRetry();
  await callApi('PATCH', RECORD_URL, { body: { Stock: 1 } });
  expect(inFlight()).toBe(0);
});

test('a JSON body in the options is sent as JSON with a Content-Type', async () => {
  fetchMock.mockResolvedValueOnce(json(201, CREATED));
  const result = await callApi('POST', RECORDS_URL, { body: { Title: 'Kettle', Stock: 2 } });
  expect(result).toEqual(CREATED);
  expect(initOf(0).body).toBe('{"Title":"Kettle","Stock":2}');
  expect(headersOf(0).get('Content-Type')).toBe('application/json');
  expect(headersOf(0).get('X-SecurityID')).toBe('tok-1');
});

test('a FormData body is sent as it is, with no Content-Type', async () => {
  const form = new FormData();
  form.append('Title', 'Kettle');
  fetchMock.mockResolvedValueOnce(json(201, CREATED));
  const result = await callApi('POST', RECORDS_URL, { body: form });
  expect(result).toEqual(CREATED);
  expect(initOf(0).body).toBe(form);
  expect(headersOf(0).get('Content-Type')).toBeNull();
  expect(headersOf(0).get('X-SecurityID')).toBe('tok-1');
  expect(headersOf(0).get('Accept')).toBe('application/json');
});

test('the CSRF resend carries the same FormData body and signal', async () => {
  queueCsrfRetry();
  const form = new FormData();
  form.append('Stock', '1');
  const controller = new AbortController();
  const result = await callApi('PATCH', RECORD_URL, { body: form, signal: controller.signal });
  expect(result).toEqual(PATCHED);
  expect(fetchMock).toHaveBeenCalledTimes(3);
  expect(initOf(2).body).toBe(form);
  expect(headersOf(2).get('Content-Type')).toBeNull();
  expect(headersOf(2).get('X-SecurityID')).toBe('tok-2');
  expect(initOf(0).signal).toBe(controller.signal);
  expect(initOf(2).signal).toBe(controller.signal);
});

test('the headers option is sent', async () => {
  fetchMock.mockResolvedValueOnce(json(200, PATCHED));
  await callApi('PATCH', RECORD_URL, { body: { Stock: 5 }, headers: { 'If-Match': '"etag-1"' } });
  expect(headersOf(0).get('If-Match')).toBe('"etag-1"');
  expect(initOf(0).body).toBe('{"Stock":5}');
  expect(headersOf(0).get('X-SecurityID')).toBe('tok-1');
});

test('the signal goes to fetch, and an aborted signal rejects the call', async () => {
  stubLocation();
  const before = window.location.href;
  const controller = new AbortController();
  fetchMock.mockImplementation(
    (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          reject(new DOMException('The operation was aborted.', 'AbortError'));
        });
      }),
  );
  const pending = callApi('GET', RECORDS_URL, { signal: controller.signal });
  expect(inFlight()).toBe(1);
  expect(initOf(0).signal).toBe(controller.signal);
  controller.abort();
  const error: unknown = await pending.catch((caught: unknown) => caught);
  expect(error).toBeInstanceOf(DOMException);
  expect(error).toMatchObject({ name: 'AbortError' });
  expect(error).not.toBeInstanceOf(ApiError);
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(inFlight()).toBe(0);
  expect(window.location.href).toBe(before);
});

test('a 401 goes to the login page under the configured base URL', async () => {
  configureApi({ apiUrl: '/sub/admin/api', csrfToken: 'tok-1', baseUrl: '/sub/' });
  stubLocation();
  fetchMock.mockResolvedValueOnce(json(401, envelope('unauthenticated', 'Not logged in')));
  const error: unknown = await callApi('GET', RECORDS_URL).catch((caught: unknown) => caught);
  expect(window.location.href).toBe(
    `/sub/Security/login?BackURL=${encodeURIComponent(`${LIST_PATH}?page=2&q=a b`)}`,
  );
  expect(error).toBeInstanceOf(ApiError);
  expect(error).toMatchObject({ status: 401, code: 'unauthenticated' });
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

test('403 sudo_required awaits the handler and, on true, resends the request once', async () => {
  fetchMock
    .mockResolvedValueOnce(json(403, envelope('sudo_required', 'Sudo mode is required')))
    .mockResolvedValueOnce(json(200, PATCHED));
  let confirm: (confirmed: boolean) => void = () => {};
  const pending = new Promise<boolean>((done) => {
    confirm = done;
  });
  const handler = vi.fn(() => pending);
  setSudoHandler(handler);
  const call = callApi('PATCH', RECORD_URL, {
    body: { Stock: 5 },
    headers: { 'If-Match': '"etag-1"' },
  });
  await vi.waitFor(() => expect(handler).toHaveBeenCalledTimes(1));
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(handler).toHaveBeenCalledWith();
  confirm(true);
  const result = await call;
  expect(result).toEqual(PATCHED);
  expect(fetchMock).toHaveBeenCalledTimes(2);
  expect(handler).toHaveBeenCalledTimes(1);
  expect(urlOf(1)).toBe(RECORD_URL);
  expect(initOf(1).method).toBe('PATCH');
  expect(initOf(1).body).toBe('{"Stock":5}');
  expect(headersOf(1).get('If-Match')).toBe('"etag-1"');
  expect(headersOf(1).get('X-SecurityID')).toBe('tok-1');
});

test('403 sudo_required throws its ApiError when the handler resolves false', async () => {
  fetchMock.mockResolvedValue(json(403, envelope('sudo_required', 'Sudo mode is required')));
  const handler = vi.fn(() => Promise.resolve(false));
  setSudoHandler(handler);
  const error: unknown = await callApi('DELETE', RECORD_URL).catch((caught: unknown) => caught);
  expect(error).toBeInstanceOf(ApiError);
  expect(error).toMatchObject({
    status: 403,
    code: 'sudo_required',
    message: 'Sudo mode is required',
  });
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(handler).toHaveBeenCalledTimes(1);
});

test('a second sudo_required throws, with no further resend and one ask of the handler', async () => {
  fetchMock
    .mockResolvedValueOnce(json(403, envelope('sudo_required', 'First')))
    .mockResolvedValueOnce(json(403, envelope('sudo_required', 'Second')))
    .mockResolvedValue(json(500, envelope('server_error', 'should not be called')));
  const handler = vi.fn(() => Promise.resolve(true));
  setSudoHandler(handler);
  const error: unknown = await callApi('POST', RECORDS_URL, {
    body: { Title: 'A' },
  }).catch((caught: unknown) => caught);
  expect(error).toBeInstanceOf(ApiError);
  expect(error).toMatchObject({ status: 403, code: 'sudo_required', message: 'Second' });
  expect(fetchMock).toHaveBeenCalledTimes(2);
  expect(handler).toHaveBeenCalledTimes(1);
});

test('an error other than sudo_required never calls the handler', async () => {
  fetchMock.mockResolvedValue(json(403, envelope('forbidden', 'Not allowed')));
  const handler = vi.fn(() => Promise.resolve(true));
  setSudoHandler(handler);
  const error: unknown = await callApi('PATCH', RECORD_URL, { body: {} }).catch(
    (caught: unknown) => caught,
  );
  expect(error).toBeInstanceOf(ApiError);
  expect(error).toMatchObject({ status: 403, code: 'forbidden' });
  expect(handler).not.toHaveBeenCalled();
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

test('a sudo resend leaves the probe counter at 0', async () => {
  fetchMock
    .mockResolvedValueOnce(json(403, envelope('sudo_required', 'x')))
    .mockResolvedValueOnce(json(200, PATCHED));
  setSudoHandler(() => Promise.resolve(true));
  await callApi('PATCH', RECORD_URL, { body: { Stock: 1 } });
  expect(inFlight()).toBe(0);
});

const callRaw = async (body?: unknown): Promise<Response> => {
  const result = await callApi<Response>('POST', RECORDS_URL, { raw: true, body });
  if (result === null) {
    throw new Error('A raw call resolved null');
  }
  return result;
};

test('raw true resolves the Response unread', async () => {
  fetchMock.mockResolvedValueOnce(
    new Response('a,b\r\n', { status: 200, headers: { 'Content-Type': 'text/csv' } }),
  );
  const result = await callRaw({});
  expect(result).toBeInstanceOf(Response);
  expect(result.bodyUsed).toBe(false);
  expect(await result.text()).toBe('a,b\r\n');
  expect(headersOf(0).get('X-SecurityID')).not.toBeNull();
});

test('raw true resolves a 204 answer as a Response', async () => {
  fetchMock.mockResolvedValueOnce(noContent());
  const result = await callRaw();
  expect(result).toBeInstanceOf(Response);
  expect(result.status).toBe(204);
});

test('raw true still throws the error envelope', async () => {
  fetchMock.mockResolvedValueOnce(json(400, envelope('invalid_sort', 'Bad sort')));
  const error: unknown = await callApi('POST', RECORDS_URL, { raw: true }).catch(
    (caught: unknown) => caught,
  );
  expect(error).toBeInstanceOf(ApiError);
  expect(error).toMatchObject({ status: 400, code: 'invalid_sort', message: 'Bad sort' });
});

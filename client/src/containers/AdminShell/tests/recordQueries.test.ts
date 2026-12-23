import { QueryClient, type FetchQueryOptions } from '@tanstack/react-query';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { RECORDS, addressOf, urlOf } from '../../../esm/tests/shellHarness';
import { configureApi } from '../../../lib/api/api';
import { recordQueryOptions, schemaQueryOptions } from '../recordQueries';
import { RECORD } from './recordFixtures';

const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  configureApi({ apiUrl: '/admin/api', csrfToken: 'tok-1', baseUrl: '/' });
  fetchMock.mockReset();
  fetchMock.mockImplementation(
    (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          reject(new DOMException('The operation was aborted.', 'AbortError'));
        });
      }),
  );
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const RECORD_URL = `${addressOf(RECORDS)}/${RECORD.ID}`;
const SCHEMA_URL = `${RECORD_URL}/schema`;

test.each<{
  name: string;
  url: string;
  options: FetchQueryOptions<unknown, Error, unknown, string[]>;
}>([
  { name: 'record', url: RECORD_URL, options: recordQueryOptions(RECORD_URL) },
  { name: 'schema', url: SCHEMA_URL, options: schemaQueryOptions(SCHEMA_URL) },
])(
  'the $name query hands its signal to fetch, and cancelling aborts it',
  async ({ url, options }) => {
    const queryClient = new QueryClient();
    const pending = queryClient.fetchQuery(options).catch(() => undefined);
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const call = fetchMock.mock.calls[0];
    const signal = call?.[1]?.signal;
    expect(urlOf(call?.[0] ?? '')).toBe(url);
    expect(signal).toBeInstanceOf(AbortSignal);
    await queryClient.cancelQueries({ queryKey: options.queryKey });
    await pending;
    expect(signal?.aborted).toBe(true);
  },
);

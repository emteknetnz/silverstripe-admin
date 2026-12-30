import {
  QueryClient,
  QueryClientProvider,
  onlineManager,
  useMutation,
  useQuery,
} from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { callApi, configureApi } from '../../lib/api/api';
import { queryClientConfig } from '../bootShell';
import { API_URL, ROOT, flush } from './shellHarness';

const CONNECTION_FAILED_MESSAGE = 'The server could not be reached. Try again.';
const URL = `${API_URL}/stock/items`;
const WRITE = 'Write';

afterEach(() => {
  cleanup();
  onlineManager.setOnline(true);
  vi.unstubAllGlobals();
});

const ReadAndWrite = () => {
  const read = useQuery({ queryKey: [URL], queryFn: () => callApi('GET', URL), retry: false });
  const write = useMutation({ mutationFn: () => callApi('POST', URL, { body: {} }) });
  return (
    <>
      {read.error && <p role="alert">{read.error.message}</p>}
      {write.error && <p role="alert">{write.error.message}</p>}
      <button type="button" onClick={() => write.mutate()}>
        {WRITE}
      </button>
    </>
  );
};

test('a read and a write made while the browser is offline fail at once and are not sent later', async () => {
  const fetchMock = vi.fn(() => Promise.reject(new TypeError('Failed to fetch')));
  vi.stubGlobal('fetch', fetchMock);
  configureApi({ apiUrl: API_URL, csrfToken: ROOT.csrfToken, baseUrl: ROOT.config.baseUrl });
  onlineManager.setOnline(false);
  render(
    <QueryClientProvider client={new QueryClient(queryClientConfig)}>
      <ReadAndWrite />
    </QueryClientProvider>,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Write' }));
  await waitFor(() =>
    expect(screen.queryAllByRole('alert').map((alert) => alert.textContent)).toEqual([
      CONNECTION_FAILED_MESSAGE,
      CONNECTION_FAILED_MESSAGE,
    ]),
  );
  expect(fetchMock).toHaveBeenCalledTimes(2);

  onlineManager.setOnline(true);
  await flush();
  expect(fetchMock).toHaveBeenCalledTimes(2);
});

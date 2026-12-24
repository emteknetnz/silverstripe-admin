/* eslint-disable react/jsx-no-literals -- test text, not a user-facing string */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { readFixture } from '../../../../contract/tests/readFixture';
import type { PagedList } from '../../../../contract/types';
import { API_URL, RECORDS, ROOT, addressOf } from '../../../../esm/tests/shellHarness';
import { configureApi } from '../../../../lib/api/api';
import { answer, answerKey, stubApi } from '../../tests/recordHarness';
import { useList, useLocalListState } from '../useList';

const LIST = { ...readFixture<PagedList>('paged-list.fields-records'), total: 45 };
const LIST_URL = addressOf(RECORDS);

beforeEach(() => {
  window.history.replaceState(null, '', '/admin/elsewhere?keep=1');
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const Probe = () => {
  const state = useLocalListState();
  const { data, total } = useList({ listUrl: LIST_URL, state, pageSize: 20 });
  return (
    <div>
      <p>{`offset ${state.offset}, sort "${state.sort}", q "${state.q}"`}</p>
      <p>{`total ${total}`}</p>
      <button
        type="button"
        onClick={() => state.setState({ offset: 20, sort: '-Title', q: 'widget' })}
      >
        Change
      </button>
      <ul>
        {data?.items.map((item) => (
          <li key={item.ID}>{String(item.Title)}</li>
        ))}
      </ul>
    </div>
  );
};

const setup = async () => {
  configureApi({ apiUrl: API_URL, csrfToken: ROOT.csrfToken, baseUrl: ROOT.config.baseUrl });
  const api = stubApi({ [answerKey('GET', LIST_URL)]: answer(LIST) });
  const historyLength = window.history.length;
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <Probe />
    </QueryClientProvider>,
  );
  await screen.findByText(String(LIST.items[0].Title));
  const listCalls = () => api.callsTo('GET', LIST_URL).map((call) => new URL(call.url, 'http://x'));
  return { listCalls, historyLength };
};

const expectUrlUntouched = (historyLength: number) => {
  expect(window.location.pathname).toBe('/admin/elsewhere');
  expect(window.location.search).toBe('?keep=1');
  expect(window.history.length).toBe(historyLength);
};

test('the local list state starts on page 1, unsorted and unsearched, and leaves the URL alone', async () => {
  const { listCalls, historyLength } = await setup();
  expect(screen.getByText('offset 0, sort "", q ""')).toBeTruthy();
  expect(screen.getByText('total 45')).toBeTruthy();
  const calls = listCalls();
  expect(calls).toHaveLength(1);
  expect([...calls[0].searchParams.keys()].sort()).toEqual(['limit', 'offset']);
  expect(calls[0].searchParams.get('limit')).toBe('20');
  expect(calls[0].searchParams.get('offset')).toBe('0');
  expect(calls[0].searchParams.has('sort')).toBe(false);
  expect(calls[0].searchParams.has('q')).toBe(false);
  expectUrlUntouched(historyLength);
});

test('a change of the local list state is sent to the list and leaves the URL alone', async () => {
  const { listCalls, historyLength } = await setup();
  await userEvent.click(screen.getByRole('button', { name: 'Change' }));
  await screen.findByText('offset 20, sort "-Title", q "widget"');
  await waitFor(() => {
    const params = listCalls().at(-1)!.searchParams;
    expect(params.get('offset')).toBe('20');
    expect(params.get('sort')).toBe('-Title');
    expect(params.get('q')).toBe('widget');
    expect(params.get('limit')).toBe('20');
  });
  expectUrlUntouched(historyLength);
});

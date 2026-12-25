import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { readFixture } from '../../../../contract/tests/readFixture';
import type { FormField, PagedList } from '../../../../contract/types';
import { API_URL, ROOT, flush } from '../../../../esm/tests/shellHarness';
import { getFixtureField } from '../../../../fields/tests/fixtureField';
import { configureApi } from '../../../../lib/api/api';
import { answer, answerKey, seedExtension, stubApi } from '../../tests/recordHarness';
import { RelationGrid } from '../RelationGrid';

const ROWS_FIELD = getFixtureField('Rows', 'form-schema.fields-record-relations').field;
const ROWS_URL = '/admin/api/admin/fields-records/1/rows';
const ROWS_LIST = readFixture<PagedList>('paged-list.fields-rows');
const EXTENSION_URL = '/_resources/app/client/dist/relation-context-probe.js';
const DONE_URL = '/_resources/app/client/dist/relation-context-done.js';

type Action = { name: string; label: string; onClick?: () => unknown };
type ContextCalls = Record<'bulk' | 'toolbar' | 'row', unknown[][]>;

/** A copy of a recorded field whose relation has these keys changed */
const withRelation = (field: FormField, changes: Record<string, unknown>): FormField => {
  const relation: unknown = field.data?.relation;
  if (typeof relation !== 'object' || relation === null) {
    throw new Error('The recorded field has no relation');
  }
  return { ...field, data: { ...field.data, relation: { ...relation, ...changes } } };
};

const extendedRows = (url: string) =>
  withRelation(withRelation(ROWS_FIELD, { editable: [] }), { extensions: [url] });

beforeEach(() => {
  window.history.replaceState(null, '', '/admin/elsewhere?keep=1');
  configureApi({ apiUrl: API_URL, csrfToken: ROOT.csrfToken, baseUrl: ROOT.config.baseUrl });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const renderGrid = (field: FormField) =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <RelationGrid
        {...field}
        value={undefined}
        onChange={vi.fn()}
        onBlur={vi.fn()}
        message={null}
        readOnly={field.readOnly}
        describedBy={undefined}
      />
    </QueryClientProvider>,
  );

const bodyRows = () =>
  screen.queryAllByRole('row').filter((row) => within(row).queryAllByRole('cell').length > 0);

const waitForRows = (count: number) => waitFor(() => expect(bodyRows()).toHaveLength(count));

const checkRows = async (...labels: string[]) => {
  for (const label of labels) {
    await userEvent.click(screen.getByRole('checkbox', { name: label }));
  }
};

const lastOf = <T,>(items: T[]) => items[items.length - 1];

const rowsApi = () => stubApi({ [answerKey('GET', ROWS_URL)]: answer(ROWS_LIST) });

test('the three points of a relation grid receive the list context', async () => {
  const calls: ContextCalls = { bulk: [], toolbar: [], row: [] };
  await seedExtension(EXTENSION_URL, {
    updateBulkActions: (actions: Action[], ...rest: unknown[]) => {
      calls.bulk.push(rest);
      return [...actions, { name: 'probe', label: 'Probe rows', onClick: vi.fn() }];
    },
    updateListToolbar: (items: Action[], ...rest: unknown[]) => {
      calls.toolbar.push(rest);
      return [...items, { name: 'tool', label: 'Probe tool', onClick: vi.fn() }];
    },
    updateListRowActions: (actions: Action[], ...rest: unknown[]) => {
      calls.row.push(rest);
      return [...actions, { name: 'rowprobe', label: 'Row probe', onClick: vi.fn() }];
    },
  });
  const field = extendedRows(EXTENSION_URL);
  const items = ROWS_LIST.items.map((item, index) =>
    index === 0 ? { ...item, meta: { ...item.meta, extensions: [EXTENSION_URL] } } : item,
  );
  stubApi({ [answerKey('GET', ROWS_URL)]: answer({ ...ROWS_LIST, items }) });
  renderGrid(field);
  await waitForRows(20);
  await screen.findByRole('button', { name: 'Probe rows' });
  await screen.findByRole('button', { name: 'Probe tool' });
  await screen.findByRole('button', { name: 'Row probe' });
  const relation: unknown = field.data?.relation;
  [lastOf(calls.bulk), lastOf(calls.toolbar), lastOf(calls.row)].forEach(([, context]) => {
    expect(context).toMatchObject({ list: ROWS_URL, selection: [] });
    expect(context).toHaveProperty('query', { q: '', sort: '' });
  });
  await userEvent.type(screen.getByRole('searchbox', { name: 'Search' }), 'Row');
  await userEvent.click(screen.getByRole('button', { name: 'Search' }));
  const header = screen.getAllByRole('columnheader').find((cell) => cell.textContent === 'Title')!;
  await userEvent.click(within(header).getByRole('button', { name: 'Title' }));
  await checkRows('Row 1');
  await waitFor(() => expect(lastOf(calls.bulk)[1]).toHaveProperty('selection.length', 1));
  [lastOf(calls.bulk), lastOf(calls.toolbar), lastOf(calls.row)].forEach(([, context]) => {
    expect(context).toMatchObject({ list: ROWS_URL });
    expect(context).toHaveProperty('query', { q: 'Row', sort: 'Title' });
    expect(context).toHaveProperty('selection.length', 1);
    expect(context).toHaveProperty('selection.0.ID', 1);
  });
  expect(lastOf(calls.bulk)[0]).toEqual(relation);
  expect(lastOf(calls.toolbar)[0]).toEqual(relation);
});

test('a relation grid bulk action that returns a promise refetches the rows and clears the selection', async () => {
  await seedExtension(DONE_URL, {
    updateBulkActions: (actions: Action[]) => [
      ...actions,
      { name: 'done', label: 'Done rows', onClick: () => Promise.resolve() },
    ],
  });
  const api = rowsApi();
  const rowsGets = () => api.callsTo('GET', ROWS_URL).length;
  renderGrid(extendedRows(DONE_URL));
  await waitForRows(20);
  const done = await screen.findByRole('button', { name: 'Done rows' });
  await checkRows('Row 1', 'Row 2');
  await flush();
  const before = rowsGets();
  await userEvent.click(done);
  await waitFor(() => expect(rowsGets()).toBe(before + 1));
  await flush();
  expect(rowsGets()).toBe(before + 1);
  within(screen.getByRole('table'))
    .getAllByRole<HTMLInputElement>('checkbox')
    .forEach((box) => expect(box.checked).toBe(false));
  expect(api.calls.filter((call) => call.method === 'DELETE')).toHaveLength(0);
});

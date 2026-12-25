import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { expectConsole } from '../../../../../../../../../tests/setup/console-guard';
import { readFixture } from '../../../../contract/tests/readFixture';
import type { ErrorEnvelope, FormField, PagedList } from '../../../../contract/types';
import { API_URL, ROOT, flush, json } from '../../../../esm/tests/shellHarness';
import { getFixtureField } from '../../../../fields/tests/fixtureField';
import { configureApi } from '../../../../lib/api/api';
import { answer, answerKey, seedExtension, stubApi } from '../../tests/recordHarness';
import { RelationGrid } from '../RelationGrid';

const RELATIONS = 'form-schema.fields-record-relations';
const READ_ONLY = 'form-schema.fields-record-relations-readonly';
const ROWS_FIELD = getFixtureField('Rows', RELATIONS).field;
const TAGS_FIELD = getFixtureField('Tags', RELATIONS).field;
const ROWS_URL = '/admin/api/admin/fields-records/1/rows';
const TAGS_URL = '/admin/api/admin/fields-records/1/tags';
const ROWS_LIST = readFixture<PagedList>('paged-list.fields-rows');
const TAGS_LIST = readFixture<PagedList>('paged-list.fields-record-tags');
const NOT_FOUND = readFixture<ErrorEnvelope>('error.fields-row-delete-not-found');

const REL_PROBE_URL = '/_resources/app/client/dist/relation-bulk-probe.js';
const REL_THROWS_URL = '/_resources/app/client/dist/relation-bulk-throws.js';
const REL_NEXT_URL = '/_resources/app/client/dist/relation-bulk-next.js';
const REL_READONLY_URL = '/_resources/app/client/dist/relation-bulk-readonly.js';

type Action = { name: string; label: string; onClick: (rows?: unknown) => void };

const noContent = () => new Response(null, { status: 204 });
const notFound = () => json(404, NOT_FOUND);

/** A copy of a recorded field whose relation has these keys changed */
const withRelation = (field: FormField, changes: Record<string, unknown>): FormField => {
  const relation: unknown = field.data?.relation;
  if (typeof relation !== 'object' || relation === null) {
    throw new Error('The recorded field has no relation');
  }
  return { ...field, data: { ...field.data, relation: { ...relation, ...changes } } };
};

const PLAIN_ROWS = withRelation(ROWS_FIELD, { editable: [] });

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

const caption = () => screen.getByRole('table').querySelector('caption')!;

const SELECT_ALL = { name: 'Select all on this page' };

const calls = (api: ReturnType<typeof stubApi>, method: string) =>
  api.calls.filter((call) => call.method === method);

const rowsGetCalls = (api: ReturnType<typeof stubApi>) => api.callsTo('GET', ROWS_URL).length;

const rowsApi = (answers: Record<string, () => Response> = {}) =>
  stubApi({ [answerKey('GET', ROWS_URL)]: answer(ROWS_LIST), ...answers });

const checkRows = async (...labels: string[]) => {
  for (const label of labels) {
    await userEvent.click(screen.getByRole('checkbox', { name: label }));
  }
};

test('bulk delete of two rows, one failing, says Deleted 1 items and lists the failed row', async () => {
  const api = rowsApi({
    [answerKey('DELETE', `${ROWS_URL}/1`)]: noContent,
    [answerKey('DELETE', `${ROWS_URL}/2`)]: notFound,
  });
  renderGrid(PLAIN_ROWS);
  await waitForRows(20);
  await checkRows('Row 1', 'Row 2');
  await userEvent.click(screen.getByRole('button', { name: 'Delete selected' }));
  await userEvent.click(screen.getByRole('button', { name: 'Confirm delete selected' }));
  await waitFor(() => expect(screen.getByRole('status').textContent).toBe('Deleted 1 items'));
  expect(screen.queryByRole('button', { name: 'Confirm delete selected' })).toBeNull();
  const deletes = calls(api, 'DELETE');
  expect(deletes.map((call) => call.path).sort()).toEqual([`${ROWS_URL}/1`, `${ROWS_URL}/2`]);
  deletes.forEach((call) => expect(call.headers.has('If-Match')).toBe(false));
  expect(document.activeElement).toBe(caption());
  const alerts = screen.getAllByRole('alert');
  expect(alerts).toHaveLength(1);
  expect(alerts[0].textContent?.trim()).toBe('Row 2: The address does not exist.');
  await waitFor(() => expect(rowsGetCalls(api)).toBe(2));
  await flush();
  expect(rowsGetCalls(api)).toBe(2);
  within(screen.getByRole('table'))
    .getAllByRole<HTMLInputElement>('checkbox')
    .forEach((box) => expect(box.checked).toBe(false));
  expect(screen.getByRole('button', { name: 'Delete selected' }).hasAttribute('disabled')).toBe(
    true,
  );
});

test('the selection column of a relation grid, and Delete selected disabled with no row checked', async () => {
  const api = rowsApi();
  const confirm = vi.spyOn(window, 'confirm');
  renderGrid(PLAIN_ROWS);
  await waitForRows(20);
  const headers = screen.getAllByRole('columnheader');
  expect(headers).toHaveLength(4);
  expect(within(headers[0]).getByRole('checkbox', SELECT_ALL)).toBeTruthy();
  expect(headers[0].textContent).toBe('');
  const rows = bodyRows();
  rows.forEach((row) => expect(within(row).getAllByRole('cell')).toHaveLength(4));
  expect(
    within(within(rows[0]).getAllByRole('cell')[0]).getByRole('checkbox', { name: 'Row 1' }),
  ).toBeTruthy();
  expect(
    within(within(rows[19]).getAllByRole('cell')[0]).getByRole('checkbox', { name: 'Row 20' }),
  ).toBeTruthy();
  const remove = screen.getByRole('button', { name: 'Delete selected' });
  expect(remove.getAttribute('type')).toBe('button');
  expect(screen.getByRole('table').contains(remove)).toBe(false);
  expect(remove.hasAttribute('disabled')).toBe(true);
  const boxes = rows.map((row) => within(row).getByRole<HTMLInputElement>('checkbox'));
  expect(boxes).toHaveLength(20);
  await userEvent.click(screen.getByRole('checkbox', SELECT_ALL));
  boxes.forEach((box) => expect(box.checked).toBe(true));
  expect(remove.hasAttribute('disabled')).toBe(false);
  await userEvent.click(screen.getByRole('checkbox', SELECT_ALL));
  boxes.forEach((box) => expect(box.checked).toBe(false));
  expect(remove.hasAttribute('disabled')).toBe(true);
  expect(calls(api, 'DELETE')).toHaveLength(0);
  expect(confirm).toHaveBeenCalledTimes(0);
});

test('a many_many grid unlinks the selected rows and says Unlinked 2 items', async () => {
  const ids = TAGS_LIST.items.map((item) => item.ID);
  const api = stubApi({
    [answerKey('GET', TAGS_URL)]: answer(TAGS_LIST),
    ...Object.fromEntries(ids.map((id) => [answerKey('DELETE', `${TAGS_URL}/${id}`), noContent])),
  });
  renderGrid(TAGS_FIELD);
  await waitForRows(2);
  expect(screen.queryByRole('button', { name: 'Delete selected' })).toBeNull();
  await userEvent.click(screen.getByRole('checkbox', SELECT_ALL));
  await userEvent.click(screen.getByRole('button', { name: 'Unlink selected' }));
  await waitFor(() => expect(screen.getByRole('status').textContent).toBe('Unlinked 2 items'));
  expect(
    calls(api, 'DELETE')
      .map((call) => call.path)
      .sort(),
  ).toEqual(ids.map((id) => `${TAGS_URL}/${id}`).sort());
  expect(document.activeElement).toBe(caption());
  expect(screen.queryByRole('alert')).toBeNull();
});

test('when every selected row fails, focus stays and the status is unchanged', async () => {
  const api = rowsApi({
    [answerKey('DELETE', `${ROWS_URL}/1`)]: notFound,
    [answerKey('DELETE', `${ROWS_URL}/2`)]: notFound,
  });
  renderGrid(PLAIN_ROWS);
  await waitForRows(20);
  await checkRows('Row 1', 'Row 2');
  await userEvent.click(screen.getByRole('button', { name: 'Delete selected' }));
  await userEvent.click(screen.getByRole('button', { name: 'Confirm delete selected' }));
  const alert = await screen.findByRole('alert');
  expect(alert.textContent).toContain('Row 1: The address does not exist.');
  expect(alert.textContent).toContain('Row 2: The address does not exist.');
  await flush();
  expect(screen.getByRole('status').textContent).toBe('');
  const confirmDelete = screen.getByRole('button', { name: 'Confirm delete selected' });
  expect(confirmDelete.hasAttribute('disabled')).toBe(false);
  expect(screen.getByRole('button', { name: 'Cancel' })).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Delete selected' })).toBeNull();
  expect(document.activeElement).toBe(confirmDelete);
  expect(document.activeElement).not.toBe(caption());
  expect(calls(api, 'DELETE')).toHaveLength(2);
});

test('a relation extension sees the core remove action and data.relation, and its bulk action gets the checked rows', async () => {
  const field = withRelation(PLAIN_ROWS, { extensions: [REL_PROBE_URL] });
  const relation: unknown = field.data?.relation;
  const bulkCalls: { names: string[]; list: unknown }[] = [];
  const toolbarCalls: { names: string[]; list: unknown }[] = [];
  const onClick = vi.fn<(rows: { ID: number }[]) => void>();
  await seedExtension(REL_PROBE_URL, {
    updateBulkActions: (actions: Action[], list: unknown) => {
      bulkCalls.push({ names: actions.map((action) => action.name), list });
      return [...actions, { name: 'probe', label: 'Probe rows', onClick }];
    },
    updateListToolbar: (items: Action[], list: unknown) => {
      toolbarCalls.push({ names: items.map((item) => item.name), list });
      return [...items, { name: 'tool', label: 'Probe tool', onClick: vi.fn() }];
    },
  });
  const api = rowsApi();
  renderGrid(field);
  await waitForRows(20);
  const probe = await screen.findByRole('button', { name: 'Probe rows' });
  await checkRows('Row 2', 'Row 1');
  await userEvent.click(probe);
  expect(bulkCalls.length).toBeGreaterThanOrEqual(1);
  bulkCalls.forEach((call) => {
    expect(call.names).toEqual(['remove']);
    expect(call.list).toEqual(relation);
  });
  expect(toolbarCalls.length).toBeGreaterThanOrEqual(1);
  toolbarCalls.forEach((call) => {
    expect(call.names).toEqual([]);
    expect(call.list).toEqual(relation);
  });
  expect(screen.getByRole('button', { name: 'Delete selected' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Probe tool' })).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Export to CSV' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Print' })).toBeNull();
  expect(onClick).toHaveBeenCalledTimes(1);
  expect(onClick.mock.calls[0]).toHaveLength(1);
  const rows: { ID: number }[] = onClick.mock.calls[0][0];
  expect(rows.map((row) => row.ID)).toEqual([1, 2]);
  expect(rows).toEqual(ROWS_LIST.items.slice(0, 2));
  expect(calls(api, 'DELETE')).toHaveLength(0);
});

test('a throwing relation extension keeps the core bulk remove and the next extension applies', async () => {
  const thrower = vi.fn(() => {
    throw new Error('relation extension boom');
  });
  await seedExtension(REL_THROWS_URL, { updateBulkActions: thrower });
  await seedExtension(REL_NEXT_URL, {
    updateBulkActions: (actions: Action[]) => [
      ...actions,
      { name: 'probe', label: 'Probe next', onClick: vi.fn() },
    ],
  });
  rowsApi();
  renderGrid(withRelation(PLAIN_ROWS, { extensions: [REL_THROWS_URL, REL_NEXT_URL] }));
  const next = await screen.findByRole('button', { name: 'Probe next' });
  const remove = screen.getByRole('button', { name: 'Delete selected' });
  expect(remove.compareDocumentPosition(next) & Node.DOCUMENT_POSITION_FOLLOWING).not.toBe(0);
  expect(screen.getByRole('checkbox', SELECT_ALL)).toBeTruthy();
  expect(thrower.mock.calls.length).toBeGreaterThanOrEqual(1);
  thrower.mock.calls.forEach(() => expectConsole('error', 'updateBulkActions threw'));
});

test('a read-only relation grid offers no bulk action, not even an extension one', async () => {
  const readOnlyRows = getFixtureField('Rows', READ_ONLY).field;
  const seen = vi.fn();
  await seedExtension(REL_READONLY_URL, {
    updateBulkActions: (actions: Action[]) => {
      seen();
      return [...actions, { name: 'probe', label: 'Probe readonly', onClick: vi.fn() }];
    },
  });
  rowsApi();
  renderGrid(withRelation(readOnlyRows, { extensions: [REL_READONLY_URL] }));
  await waitForRows(20);
  await flush();
  expect(screen.queryAllByRole('checkbox')).toHaveLength(0);
  for (const name of ['Delete selected', 'Unlink selected', 'Probe readonly']) {
    expect(screen.queryByRole('button', { name })).toBeNull();
  }
  bodyRows().forEach((row) => expect(within(row).getAllByRole('cell')).toHaveLength(3));
});

test('the No items cell of an empty relation list spans the selection column too', async () => {
  stubApi({ [answerKey('GET', TAGS_URL)]: answer({ ...TAGS_LIST, items: [], total: 0 }) });
  renderGrid(TAGS_FIELD);
  await waitFor(() => expect(screen.getByText('No items')).toBeTruthy());
  const rows = bodyRows();
  expect(rows).toHaveLength(1);
  const cells = within(rows[0]).getAllByRole('cell');
  expect(cells).toHaveLength(1);
  expect(cells[0].textContent).toBe('No items');
  expect(cells[0].getAttribute('colspan')).toBe('3');
  expect(screen.getByRole('checkbox', SELECT_ALL)).toBeTruthy();
});

const askToDeleteTwoRows = async () => {
  const api = rowsApi({
    [answerKey('DELETE', `${ROWS_URL}/1`)]: noContent,
    [answerKey('DELETE', `${ROWS_URL}/2`)]: noContent,
  });
  renderGrid(PLAIN_ROWS);
  await waitForRows(20);
  await checkRows('Row 1', 'Row 2');
  await userEvent.click(screen.getByRole('button', { name: 'Delete selected' }));
  return api;
};

const expectRowsChecked = () => {
  for (const label of ['Row 1', 'Row 2']) {
    expect(screen.getByRole<HTMLInputElement>('checkbox', { name: label }).checked).toBe(true);
  }
};

test('Delete selected asks in place with focus on Cancel and sends nothing', async () => {
  const confirm = vi.spyOn(window, 'confirm');
  const api = await askToDeleteTwoRows();
  expect(screen.getByRole('button', { name: 'Confirm delete selected' })).toBeTruthy();
  const cancel = screen.getByRole('button', { name: 'Cancel' });
  expect(screen.queryByRole('button', { name: 'Delete selected' })).toBeNull();
  expect(document.activeElement).toBe(cancel);
  expect(screen.getByRole('table').contains(cancel)).toBe(false);
  await flush();
  expect(calls(api, 'DELETE')).toHaveLength(0);
  expect(confirm).toHaveBeenCalledTimes(0);
  expectRowsChecked();
});

test('Cancel brings back Delete selected and moves focus to it', async () => {
  const api = await askToDeleteTwoRows();
  await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  const remove = screen.getByRole('button', { name: 'Delete selected' });
  expect(document.activeElement).toBe(remove);
  expect(remove.hasAttribute('disabled')).toBe(false);
  expect(screen.queryByRole('button', { name: 'Confirm delete selected' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Cancel' })).toBeNull();
  expect(calls(api, 'DELETE')).toHaveLength(0);
  expectRowsChecked();
  expect(screen.getByRole('status').textContent).toBe('');
});

test('clearing the last checked row ends the ask and brings back Delete selected', async () => {
  await askToDeleteTwoRows();
  await userEvent.click(screen.getByRole('checkbox', { name: 'Row 1' }));
  await userEvent.click(screen.getByRole('checkbox', { name: 'Row 2' }));
  expect(screen.getByRole('button', { name: 'Delete selected' }).hasAttribute('disabled')).toBe(
    true,
  );
  expect(screen.queryByRole('button', { name: 'Confirm delete selected' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Cancel' })).toBeNull();
});

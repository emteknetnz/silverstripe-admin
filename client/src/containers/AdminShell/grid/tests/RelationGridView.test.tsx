import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { readFixture } from '../../../../contract/tests/readFixture';
import type { ApiRecord, FormField, FormSchemaAnswer, PagedList } from '../../../../contract/types';
import { API_URL, ROOT } from '../../../../esm/tests/shellHarness';
import { getFixtureField } from '../../../../fields/tests/fixtureField';
import { configureApi } from '../../../../lib/api/api';
import { DirtyRegistryProvider } from '../../../../lib/form/dirty';
import { ToastsProvider } from '../../../ToastsContainer/ToastsContainer';
import {
  answer,
  answerKey,
  seedFieldFiles,
  stubApi,
  type Answers,
} from '../../tests/recordHarness';
import { RelationGrid } from '../RelationGrid';

const RELATIONS = 'form-schema.fields-record-relations';
const READ_ONLY = 'form-schema.fields-record-relations-readonly';
const ROWS_FIELD = getFixtureField('Rows', RELATIONS).field;
const ROWS_URL = '/admin/api/admin/fields-records/1/rows';
const TAGS_URL = '/admin/api/admin/fields-records/1/tags';
const TYPES_URL = `${ROWS_URL}/types`;
const ROW_URL = '/admin/api/admin/fields-rows/1';
const ROW_SCHEMA_URL = `${ROW_URL}/schema`;
const ROW_2_URL = '/admin/api/admin/fields-rows/2';
const ROWS_LIST = readFixture<PagedList>('paged-list.fields-rows');
const TAGS_LIST = readFixture<PagedList>('paged-list.fields-record-tags');
const TYPES = readFixture<PagedList>('type-list.fields-rows');
const ROW = readFixture<ApiRecord>('record.fields-row');
const ROW_EDIT = readFixture<FormSchemaAnswer>('form-schema.fields-row-edit');

type Calls = ReturnType<typeof stubApi>['calls'];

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

const renderGrid = async (field: FormField) => {
  await seedFieldFiles(ROW_EDIT);
  return render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <ToastsProvider>
        <DirtyRegistryProvider>
          <RelationGrid
            {...field}
            value={undefined}
            onChange={vi.fn()}
            onBlur={vi.fn()}
            message={null}
            readOnly={field.readOnly}
            describedBy={undefined}
          />
        </DirtyRegistryProvider>
      </ToastsProvider>
    </QueryClientProvider>,
  );
};

const bodyRows = () =>
  screen.queryAllByRole('row').filter((row) => within(row).queryAllByRole('cell').length > 0);

const waitForRows = (count: number) => waitFor(() => expect(bodyRows()).toHaveLength(count));

const actionsCell = (row: HTMLElement) => within(row).getAllByRole('cell').at(-1)!;

const viewButton = (index: number) =>
  within(bodyRows()[index]).getByRole('button', { name: 'View' });

const pressEscape = () =>
  fireEvent.keyUp(document.activeElement!, { key: 'Escape', code: 'Escape', keyCode: 27 });

const waitForFocusInDialog = (dialog: HTMLElement) =>
  waitFor(() => expect(dialog.contains(document.activeElement)).toBe(true));

const getsOf = (calls: Calls, path: string) =>
  calls.filter((call) => call.method === 'GET' && call.path === path);

const writes = (calls: Calls) => calls.filter((call) => call.method !== 'GET');

const closers = {
  Close: () =>
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Close' })),
  Escape: pressEscape,
};

const viewAnswers = (): Answers => ({
  [answerKey('GET', ROWS_URL)]: answer(ROWS_LIST),
  [answerKey('GET', ROW_URL)]: answer(ROW),
  [answerKey('GET', ROW_SCHEMA_URL)]: answer(ROW_EDIT),
});

test.each([
  { name: 'Rows', url: ROWS_URL, list: ROWS_LIST, count: 20 },
  { name: 'Tags', url: TAGS_URL, list: TAGS_LIST, count: 2 },
])(
  'the read-only $name grid has one View button per row and no other action',
  async ({ name, url, list, count }) => {
    const api = stubApi({ [answerKey('GET', url)]: answer(list) });
    await renderGrid(getFixtureField(name, READ_ONLY).field);
    await waitForRows(count);
    for (const row of bodyRows()) {
      const buttons = within(actionsCell(row)).getAllByRole('button');
      expect(buttons).toHaveLength(1);
      expect(buttons[0].getAttribute('type')).toBe('button');
      expect(within(actionsCell(row)).getByRole('button', { name: 'View' })).toBe(buttons[0]);
    }
    for (const label of [
      'Edit',
      'Delete',
      'Unlink',
      'Add',
      'Confirm delete',
      'Confirm unlink',
      'Move up',
      'Move down',
      'Link',
    ]) {
      expect(screen.queryByRole('button', { name: label })).toBeNull();
    }
    expect(screen.queryAllByRole('checkbox')).toHaveLength(0);
    expect(api.calls.some((call) => call.path.endsWith('/types'))).toBe(false);
    expect(screen.queryByRole('dialog')).toBeNull();
  },
);

test('View opens a read-only dialog of the child with no Save and no Delete', async () => {
  const api = stubApi(viewAnswers());
  await renderGrid(getFixtureField('Rows', READ_ONLY).field);
  await waitForRows(20);
  await userEvent.click(viewButton(0));
  const dialog = await screen.findByRole('dialog', { name: 'View Row 1' });
  expect(dialog.getAttribute('aria-modal')).toBe('true');
  const titleBox = await within(dialog).findByRole<HTMLInputElement>('textbox', {
    name: 'Title',
  });
  expect(titleBox.value).toBe('Row 1');
  expect(titleBox.readOnly).toBe(true);
  for (const name of ['Price', 'Sort']) {
    const box = await within(dialog).findByRole<HTMLInputElement>('spinbutton', { name });
    expect(box.readOnly).toBe(true);
  }
  expect(within(dialog).queryByRole('button', { name: 'Save' })).toBeNull();
  expect(within(dialog).queryByRole('button', { name: 'Delete' })).toBeNull();
  expect(getsOf(api.calls, ROW_URL)).toHaveLength(1);
  expect(getsOf(api.calls, ROW_SCHEMA_URL)).toHaveLength(1);
  expect(writes(api.calls)).toEqual([]);
  await waitForFocusInDialog(dialog);
});

test.each(Object.entries(closers))(
  'the %s control closes the View dialog, sends nothing and returns focus to View',
  async (_name, close) => {
    const api = stubApi({
      [answerKey('GET', ROWS_URL)]: answer(ROWS_LIST),
      [answerKey('GET', ROW_2_URL)]: answer(ROW),
      [answerKey('GET', `${ROW_2_URL}/schema`)]: answer(ROW_EDIT),
    });
    await renderGrid(getFixtureField('Rows', READ_ONLY).field);
    await waitForRows(20);
    await userEvent.click(viewButton(1));
    const dialog = await screen.findByRole('dialog', { name: 'View Row 2' });
    await waitForFocusInDialog(dialog);
    close();
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
      expect(document.activeElement).toBe(viewButton(1));
    });
    expect(writes(api.calls)).toEqual([]);
    expect(getsOf(api.calls, ROWS_URL)).toHaveLength(1);
  },
);

test('an editable grid shows no View button', async () => {
  stubApi({
    [answerKey('GET', ROWS_URL)]: answer(ROWS_LIST),
    [answerKey('GET', TYPES_URL)]: answer(TYPES),
  });
  await renderGrid(PLAIN_ROWS);
  await waitForRows(20);
  expect(screen.queryAllByRole('button', { name: 'View' })).toHaveLength(0);
  for (const row of bodyRows()) {
    expect(within(actionsCell(row)).getAllByRole('button', { name: 'Edit' })).toHaveLength(1);
  }
});

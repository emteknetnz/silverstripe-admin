import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, vi } from 'vitest';
import { readFixture } from '../../../../contract/tests/readFixture';
import type {
  ApiRecord,
  ErrorEnvelope,
  FormField,
  FormSchemaAnswer,
  PagedList,
} from '../../../../contract/types';
import { json, urlOf } from '../../../../esm/tests/shellHarness';
import { getFixtureField } from '../../../../fields/tests/fixtureField';
import { DirtyRegistryProvider } from '../../../../lib/form/dirty';
import { ToastsProvider } from '../../../ToastsContainer/ToastsContainer';
import { answer, answerKey, pathOf, seedFieldFiles, stubApi } from '../../tests/recordHarness';
import { RelationGrid } from '../RelationGrid';

export const ROWS_FIELD = getFixtureField('Rows', 'form-schema.fields-record-relations').field;
export const READONLY_ROWS = getFixtureField(
  'Rows',
  'form-schema.fields-record-relations-readonly',
).field;
export const ROWS_URL = '/admin/api/admin/fields-records/1/rows';
const ROW = readFixture<ApiRecord>('record.fields-row');
const ROW_EDIT = readFixture<FormSchemaAnswer>('form-schema.fields-row-edit');
const ROW_URL = '/admin/api/admin/fields-rows/1';
export const ROWS_LIST = readFixture<PagedList>('paged-list.fields-rows');
export const RECORDED_PAGE_2 = readFixture<PagedList>('paged-list.fields-rows-page-2');
export const TYPES = readFixture<PagedList>('type-list.fields-rows');
export const RECORDED_OK = readFixture<PagedList>('relation-batch-result.fields-rows-batch');
export const RECORDED_422 = readFixture<ErrorEnvelope>('error.fields-rows-batch');
export const RECORDED_NOT_FOUND = readFixture<ErrorEnvelope>('error.fields-row-delete-not-found');

// The recorder numbers the IDs again in each file, so rows of two pages would share names
export const PAGE_2: PagedList = {
  ...RECORDED_PAGE_2,
  items: RECORDED_PAGE_2.items.map((item, position) => ({ ...item, ID: 21 + position })),
};
export const BATCH_OK: PagedList = {
  ...RECORDED_OK,
  items: RECORDED_OK.items.map((item, position) => (position === 1 ? { ...item, ID: 21 } : item)),
};
export const BATCH_422: ErrorEnvelope = {
  ...RECORDED_422,
  errors: [
    { ...RECORDED_422.errors[0], id: 2 },
    { ...RECORDED_422.errors[1], id: 22 },
  ],
};
export const NOT_FOUND_ROW: ErrorEnvelope = {
  ...RECORDED_NOT_FOUND,
  errors: [{ ...RECORDED_NOT_FOUND.errors[0], id: 2 }],
};
export const LIST_101: PagedList = {
  ...ROWS_LIST,
  total: 101,
  items: Array.from({ length: 101 }, (_, index) => ({
    ...ROWS_LIST.items[0],
    ID: index + 1,
    Title: `Row ${index + 1}`,
    meta: { ...ROWS_LIST.items[0].meta, title: `Row ${index + 1}` },
  })),
};

/** A copy of a recorded field whose relation has these keys changed */
export const withRelation = (field: FormField, changes: Record<string, unknown>): FormField => {
  const relation: unknown = field.data?.relation;
  if (typeof relation !== 'object' || relation === null) {
    throw new Error('The recorded field has no relation');
  }
  return { ...field, data: { ...field.data, relation: { ...relation, ...changes } } };
};

export const renderGrid = (
  field: FormField,
  wrap: (grid: React.ReactNode) => React.ReactNode = (g) => g,
) =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <ToastsProvider>
        {wrap(
          <RelationGrid
            {...field}
            value={undefined}
            onChange={vi.fn()}
            onBlur={vi.fn()}
            message={null}
            readOnly={field.readOnly}
            describedBy={undefined}
          />,
        )}
      </ToastsProvider>
    </QueryClientProvider>,
  );

export const bodyRows = () =>
  screen.queryAllByRole('row').filter((row) => within(row).queryAllByRole('cell').length > 0);

export const waitForRows = (count: number) => waitFor(() => expect(bodyRows()).toHaveLength(count));

export type Call = { method: string; path: string; url: string; headers: Headers; body: unknown };

/** Serves the list by offset and records every call; a PATCH gets the given answer */
export const stubGrid = (
  patchAnswer: () => Response = () => json(200, BATCH_OK),
  list: (offset: string | null) => PagedList = (offset) => (offset === '20' ? PAGE_2 : ROWS_LIST),
) => {
  const calls: Call[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>((input, init) => {
      const url = urlOf(input);
      const method = init?.method ?? 'GET';
      const body: unknown = typeof init?.body === 'string' ? JSON.parse(init.body) : undefined;
      calls.push({ method, path: pathOf(url), url, headers: new Headers(init?.headers), body });
      if (pathOf(url).endsWith('/types')) {
        return Promise.resolve(json(200, TYPES));
      }
      if (method === 'PATCH') {
        return Promise.resolve(patchAnswer());
      }
      return Promise.resolve(json(200, list(new URL(url, 'http://x').searchParams.get('offset'))));
    }),
  );
  return calls;
};

export const patches = (calls: Call[]) =>
  calls.filter((call) => call.method === 'PATCH' && call.path === ROWS_URL);

export const hasItems = (body: unknown): body is { items: { ID: number }[] } =>
  typeof body === 'object' && body !== null && 'items' in body && Array.isArray(body.items);

export const sortedItems = (call: Call): unknown[] => {
  if (!hasItems(call.body)) {
    throw new Error('The call has no items');
  }
  return [...call.body.items].sort((a, b) => a.ID - b.ID);
};

export const saveButton = () => screen.getByRole('button', { name: 'Save changes' });
export const discardButton = () => screen.getByRole('button', { name: 'Discard changes' });
export const isClean = () => {
  expect(saveButton().getAttribute('aria-disabled')).toBe('true');
  expect(saveButton()).toHaveProperty('disabled', false);
};
export const isDirty = () => {
  expect(saveButton().getAttribute('aria-disabled')).not.toBe('true');
  expect(saveButton()).toHaveProperty('disabled', false);
};

export const textCell = (title: string, label: string) =>
  screen.getByRole('textbox', { name: `${title} ${label}` });
export const numberCell = (title: string, label: string) =>
  screen.getByRole('spinbutton', { name: `${title} ${label}` });

/** The message the cell shows, or null when the input is not marked invalid */
export const shownError = (input: HTMLElement) =>
  input.getAttribute('aria-invalid') === 'true'
    ? (document.getElementById(input.getAttribute('aria-describedby') ?? '')?.textContent ?? null)
    : null;

export const replaceText = async (input: HTMLElement, text: string) => {
  await userEvent.clear(input);
  if (text !== '') {
    await userEvent.type(input, text);
  }
};

export const goTo = async (button: 'Next' | 'Previous', count: number) => {
  await userEvent.click(screen.getByRole('button', { name: button }));
  await waitForRows(count);
};

export const editedList = (items: PagedList['items']): PagedList => ({ ...ROWS_LIST, items });

export const renderEditable = async () => {
  await seedFieldFiles(ROW_EDIT);
  return renderGrid(ROWS_FIELD, (grid) => (
    <ToastsProvider>
      <DirtyRegistryProvider>{grid}</DirtyRegistryProvider>
    </ToastsProvider>
  ));
};

/** Serves the list that `after` gives once the Edit dialog's PATCH has been answered */
export const stubEditDialog = (after: PagedList['items']) => {
  let isEdited = false;
  const api = stubApi({
    [answerKey('GET', ROWS_URL)]: () => json(200, isEdited ? editedList(after) : ROWS_LIST),
    [answerKey('GET', `${ROWS_URL}/types`)]: answer(TYPES),
    [answerKey('GET', ROW_URL)]: answer(ROW),
    [answerKey('GET', `${ROW_URL}/schema`)]: answer(ROW_EDIT),
    [answerKey('PATCH', ROW_URL)]: () => {
      isEdited = true;
      return json(200, { ...ROW, Title: 'Row 1 edited' });
    },
    [answerKey('PATCH', ROWS_URL)]: answer(BATCH_OK),
  });
  return api;
};

export const saveRowOneInDialog = async (api: ReturnType<typeof stubApi>) => {
  await userEvent.click(within(bodyRows()[0]).getByRole('button', { name: 'Edit' }));
  const dialog = await screen.findByRole('dialog', { name: 'Edit Row 1' });
  const titleBox = await within(dialog).findByRole('textbox', { name: 'Title' });
  fireEvent.change(titleBox, { target: { value: 'Row 1 edited' } });
  await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
  await waitFor(() => {
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(api.callsTo('GET', ROWS_URL)).toHaveLength(2);
  });
};

export const rowsAfterEdit = (changes: Record<number, Record<string, unknown>> = {}) =>
  ROWS_LIST.items.map((item) =>
    item.ID === 1
      ? { ...item, Title: 'Row 1 edited', meta: { ...item.meta, title: 'Row 1 edited' } }
      : { ...item, ...changes[item.ID] },
  );

export const without = (id: number): PagedList => ({
  ...ROWS_LIST,
  total: ROWS_LIST.total - 1,
  items: ROWS_LIST.items.filter((item) => item.ID !== id),
});

export const stubRemoval = (answers: Record<string, () => Response>) => {
  let isRemoved = false;
  return stubApi({
    [answerKey('GET', ROWS_URL)]: () => json(200, isRemoved ? without(1) : ROWS_LIST),
    [answerKey('GET', `${ROWS_URL}/types`)]: answer(TYPES),
    [answerKey('DELETE', `${ROWS_URL}/1`)]: () => {
      isRemoved = true;
      return new Response(null, { status: 204 });
    },
    [answerKey('PATCH', ROWS_URL)]: answer(BATCH_OK),
    ...answers,
  });
};

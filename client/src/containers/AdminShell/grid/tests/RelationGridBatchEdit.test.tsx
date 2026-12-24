import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { readFixture } from '../../../../contract/tests/readFixture';
import type { ErrorEnvelope, FormField, PagedList } from '../../../../contract/types';
import { API_URL, ROOT, json, urlOf } from '../../../../esm/tests/shellHarness';
import { getFixtureField } from '../../../../fields/tests/fixtureField';
import { configureApi } from '../../../../lib/api/api';
import type { Submission } from '../../../../lib/form/context';
import { DirtyRegistryProvider } from '../../../../lib/form/dirty';
import { FormStateProvider } from '../../../../lib/form/FormStateProvider';
import { useFormState } from '../../../../lib/form/hooks';
import { RegistryProbe, pathOf } from '../../tests/recordHarness';
import { RelationGrid } from '../RelationGrid';

const ROWS_FIELD = getFixtureField('Rows', 'form-schema.fields-record-relations').field;
const READONLY_ROWS = getFixtureField('Rows', 'form-schema.fields-record-relations-readonly').field;
const ROWS_URL = '/admin/api/admin/fields-records/1/rows';
const ROWS_LIST = readFixture<PagedList>('paged-list.fields-rows');
const RECORDED_PAGE_2 = readFixture<PagedList>('paged-list.fields-rows-page-2');
const TYPES = readFixture<PagedList>('type-list.fields-rows');
const RECORDED_OK = readFixture<PagedList>('plain-list.fields-rows-batch');
const RECORDED_422 = readFixture<ErrorEnvelope>('error.fields-rows-batch');
const RECORDED_NOT_FOUND = readFixture<ErrorEnvelope>('error.fields-row-delete-not-found');

// The recorder numbers the IDs again in each file, so rows of two pages would share names
const PAGE_2: PagedList = {
  ...RECORDED_PAGE_2,
  items: RECORDED_PAGE_2.items.map((item, position) => ({ ...item, ID: 21 + position })),
};
const BATCH_OK: PagedList = {
  ...RECORDED_OK,
  items: RECORDED_OK.items.map((item, position) => (position === 1 ? { ...item, ID: 21 } : item)),
};
const BATCH_422: ErrorEnvelope = {
  ...RECORDED_422,
  errors: [
    { ...RECORDED_422.errors[0], id: 2 },
    { ...RECORDED_422.errors[1], id: 22 },
  ],
};
const NOT_FOUND_ROW: ErrorEnvelope = {
  ...RECORDED_NOT_FOUND,
  errors: [{ ...RECORDED_NOT_FOUND.errors[0], id: 2 }],
};
const LIST_101: PagedList = {
  ...ROWS_LIST,
  total: 101,
  items: Array.from({ length: 101 }, (_, index) => ({
    ...ROWS_LIST.items[0],
    ID: index + 1,
    Title: `Row ${index + 1}`,
  })),
};

/** A copy of a recorded field whose relation has these keys changed */
const withRelation = (field: FormField, changes: Record<string, unknown>): FormField => {
  const relation: unknown = field.data?.relation;
  if (typeof relation !== 'object' || relation === null) {
    throw new Error('The recorded field has no relation');
  }
  return { ...field, data: { ...field.data, relation: { ...relation, ...changes } } };
};

beforeEach(() => {
  window.history.replaceState(null, '', '/admin/elsewhere?keep=1');
  configureApi({ apiUrl: API_URL, csrfToken: ROOT.csrfToken, baseUrl: ROOT.config.baseUrl });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const renderGrid = (
  field: FormField,
  wrap: (grid: React.ReactNode) => React.ReactNode = (g) => g,
) =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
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
    </QueryClientProvider>,
  );

const bodyRows = () =>
  screen.queryAllByRole('row').filter((row) => within(row).queryAllByRole('cell').length > 0);

const waitForRows = (count: number) => waitFor(() => expect(bodyRows()).toHaveLength(count));

type Call = { method: string; path: string; url: string; headers: Headers; body: unknown };

/** Serves the list by offset and records every call; a PATCH gets the given answer */
const stubGrid = (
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

const patches = (calls: Call[]) =>
  calls.filter((call) => call.method === 'PATCH' && call.path === ROWS_URL);

const hasItems = (body: unknown): body is { items: { ID: number }[] } =>
  typeof body === 'object' && body !== null && 'items' in body && Array.isArray(body.items);

const sortedItems = (call: Call): unknown[] => {
  if (!hasItems(call.body)) {
    throw new Error('The call has no items');
  }
  return [...call.body.items].sort((a, b) => a.ID - b.ID);
};

const saveButton = () => screen.getByRole('button', { name: 'Save changes' });
const discardButton = () => screen.getByRole('button', { name: 'Discard changes' });
const isClean = () => {
  expect(saveButton().getAttribute('aria-disabled')).toBe('true');
  expect(saveButton()).toHaveProperty('disabled', false);
};
const isDirty = () => {
  expect(saveButton().getAttribute('aria-disabled')).not.toBe('true');
  expect(saveButton()).toHaveProperty('disabled', false);
};

const textCell = (title: string, label: string) =>
  screen.getByRole('textbox', { name: `${title} ${label}` });
const numberCell = (title: string, label: string) =>
  screen.getByRole('spinbutton', { name: `${title} ${label}` });

/** The message the cell shows, or null when the input is not marked invalid */
const shownError = (input: HTMLElement) =>
  input.getAttribute('aria-invalid') === 'true'
    ? (document.getElementById(input.getAttribute('aria-describedby') ?? '')?.textContent ?? null)
    : null;

const replaceText = async (input: HTMLElement, text: string) => {
  await userEvent.clear(input);
  if (text !== '') {
    await userEvent.type(input, text);
  }
};

const goTo = async (button: 'Next' | 'Previous', count: number) => {
  await userEvent.click(screen.getByRole('button', { name: button }));
  await waitForRows(count);
};

test('an editable grid renders a native input per editable cell, labelled by column and row', async () => {
  const calls = stubGrid();
  renderGrid(ROWS_FIELD);
  await waitForRows(20);
  for (let n = 1; n <= 20; n += 1) {
    const title = textCell('Title', `Row ${n}`);
    expect(title.getAttribute('type')).toBe('text');
    expect(title).toHaveProperty('value', `Row ${n}`);
    const price = numberCell('Price', `Row ${n}`);
    expect(price.getAttribute('type')).toBe('number');
    expect(price).toHaveProperty('value', String(n));
  }
  expect(screen.getAllByRole('textbox')).toHaveLength(20);
  expect(screen.getAllByRole('spinbutton')).toHaveLength(20);
  expect(saveButton()).toBeTruthy();
  expect(discardButton()).toBeTruthy();
  isClean();
  expect(patches(calls)).toHaveLength(0);
});

test('Save is aria-disabled while nothing is dirty, and clicking it then sends nothing', async () => {
  const calls = stubGrid();
  renderGrid(ROWS_FIELD);
  await waitForRows(20);
  await userEvent.click(saveButton());
  isClean();
  expect(patches(calls)).toHaveLength(0);
  await userEvent.type(textCell('Title', 'Row 1'), 'x');
  isDirty();
  await userEvent.type(textCell('Title', 'Row 1'), '{Backspace}');
  expect(textCell('Title', 'Row 1')).toHaveProperty('value', 'Row 1');
  isClean();
  await userEvent.click(saveButton());
  expect(patches(calls)).toHaveLength(0);
});

test('rows edited on two pages are saved by one PATCH, and the 422 errors and edits of both pages stay', async () => {
  const calls = stubGrid(() => json(422, BATCH_422));
  renderGrid(ROWS_FIELD);
  await waitForRows(20);
  await replaceText(textCell('Title', 'Row 2'), '');
  await goTo('Next', 5);
  await replaceText(textCell('Title', 'Row 22'), '');
  await userEvent.click(saveButton());
  await waitFor(() => expect(shownError(textCell('Title', 'Row 22'))).toBe('Title is required'));
  expect(patches(calls)).toHaveLength(1);
  expect(sortedItems(patches(calls)[0])).toEqual([
    { ID: 2, Title: '' },
    { ID: 22, Title: '' },
  ]);
  expect(patches(calls)[0].headers.has('If-Match')).toBe(false);
  expect(textCell('Title', 'Row 22')).toHaveProperty('value', '');
  expect(shownError(textCell('Title', 'Row 21'))).toBeNull();
  isDirty();
  await goTo('Previous', 20);
  expect(textCell('Title', 'Row 2')).toHaveProperty('value', '');
  expect(shownError(textCell('Title', 'Row 2'))).toBe('Title is required');
  expect(shownError(textCell('Title', 'Row 1'))).toBeNull();
  expect(textCell('Title', 'Row 1')).toHaveProperty('value', 'Row 1');
  isDirty();
  await goTo('Next', 5);
  expect(textCell('Title', 'Row 22')).toHaveProperty('value', '');
  expect(shownError(textCell('Title', 'Row 22'))).toBe('Title is required');
  const alerts = screen.queryAllByRole('alert');
  expect(alerts.filter((alert) => alert.textContent?.includes('Title is required'))).toHaveLength(
    0,
  );
  expect(patches(calls)).toHaveLength(1);
});

test('a 200 answer makes every row clean with the answer values, and reads the list again', async () => {
  const calls = stubGrid(() => json(200, BATCH_OK));
  renderGrid(ROWS_FIELD);
  await waitForRows(20);
  await replaceText(textCell('Title', 'Row 1'), 'Row 1 changed');
  await goTo('Next', 5);
  await replaceText(numberCell('Price', 'Row 21'), '99.5');
  await userEvent.click(saveButton());
  await waitFor(isClean);
  expect(patches(calls)).toHaveLength(1);
  const [patch] = patches(calls);
  expect(sortedItems(patch)).toEqual([
    { ID: 1, Title: 'Row 1 changed' },
    { ID: 21, Price: 99.5 },
  ]);
  expect(sortedItems(patch)[1]).toHaveProperty('Price', 99.5);
  expect(patch.headers.has('If-Match')).toBe(false);
  const patchIndex = calls.indexOf(patch);
  expect(
    calls.slice(patchIndex + 1).some((call) => call.method === 'GET' && call.path === ROWS_URL),
  ).toBe(true);
  expect(numberCell('Price', 'Row 21')).toHaveProperty('value', '99.5');
  expect(shownError(numberCell('Price', 'Row 21'))).toBeNull();
  await goTo('Previous', 20);
  expect(textCell('Title', 'Row 1')).toHaveProperty('value', 'Row 1 changed');
  expect(shownError(textCell('Title', 'Row 1'))).toBeNull();
  expect(textCell('Title', 'Row 3')).toHaveProperty('value', 'Row 3');
  isClean();
}, 20000);

test('more than 100 dirty rows send nothing and show the alert, and 100 rows send one PATCH', async () => {
  const calls = stubGrid(
    () => json(200, BATCH_OK),
    () => LIST_101,
  );
  renderGrid(ROWS_FIELD);
  await waitForRows(101);
  const message = 'Save at most 100 changed rows at a time';
  for (let n = 1; n <= 101; n += 1) {
    await userEvent.type(textCell('Title', `Row ${n}`), 'x');
  }
  await userEvent.click(saveButton());
  expect(patches(calls)).toHaveLength(0);
  expect(
    screen.getAllByRole('alert').filter((alert) => alert.textContent === message),
  ).toHaveLength(1);
  isDirty();
  expect(textCell('Title', 'Row 101')).toHaveProperty('value', 'Row 101x');
  await userEvent.type(textCell('Title', 'Row 101'), '{Backspace}');
  await userEvent.click(saveButton());
  await waitFor(() => expect(patches(calls)).toHaveLength(1));
  expect(patches(calls)[0].body).toHaveProperty('items.length', 100);
  expect(sortedItems(patches(calls)[0])).toEqual(
    Array.from({ length: 100 }, (_, index) => ({ ID: index + 1, Title: `Row ${index + 1}x` })),
  );
}, 60000);

test('Discard changes resets the edited rows of every page and sends nothing', async () => {
  const calls = stubGrid();
  renderGrid(ROWS_FIELD);
  await waitForRows(20);
  await replaceText(textCell('Title', 'Row 1'), 'Edited 1');
  await goTo('Next', 5);
  await replaceText(numberCell('Price', 'Row 21'), '5');
  await userEvent.click(discardButton());
  expect(numberCell('Price', 'Row 21')).toHaveProperty('value', '21');
  isClean();
  await goTo('Previous', 20);
  expect(textCell('Title', 'Row 1')).toHaveProperty('value', 'Row 1');
  isClean();
  expect(patches(calls)).toHaveLength(0);
});

test('an error item with an id and no field shows as the row label and message in an alert above the table', async () => {
  const calls = stubGrid(() => json(404, NOT_FOUND_ROW));
  renderGrid(ROWS_FIELD);
  await waitForRows(20);
  await replaceText(textCell('Title', 'Row 2'), 'Edited 2');
  await userEvent.click(saveButton());
  await waitFor(() =>
    expect(
      screen
        .queryAllByRole('alert')
        .some((alert) => alert.textContent?.includes('Row 2: The address does not exist.')),
    ).toBe(true),
  );
  expect(patches(calls)).toHaveLength(1);
  expect(sortedItems(patches(calls)[0])).toEqual([{ ID: 2, Title: 'Edited 2' }]);
  const alert = screen
    .getAllByRole('alert')
    .find((candidate) => candidate.textContent?.includes('Row 2: The address does not exist.'))!;
  expect(
    alert.compareDocumentPosition(screen.getByRole('table')) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  expect(textCell('Title', 'Row 2')).toHaveProperty('value', 'Edited 2');
  expect(shownError(textCell('Title', 'Row 2'))).toBeNull();
  isDirty();
});

test('the grid reports its dirty rows to the unsaved-changes registry', async () => {
  stubGrid();
  renderGrid(ROWS_FIELD, (grid) => (
    <DirtyRegistryProvider>
      {grid}
      <RegistryProbe />
    </DirtyRegistryProvider>
  ));
  await waitForRows(20);
  expect(screen.getByText('registry clean')).toBeTruthy();
  await userEvent.type(textCell('Title', 'Row 1'), 'x');
  expect(screen.getByText('registry dirty')).toBeTruthy();
  await userEvent.click(discardButton());
  expect(screen.getByText('registry clean')).toBeTruthy();
});

const ParentProbe = () => {
  const { isDirty, dirtyNames, submit } = useFormState();
  const text = `parent ${isDirty ? 'dirty' : 'clean'}:${dirtyNames.join(',')}`;
  return (
    <>
      <p>{text}</p>
      {/* eslint-disable-next-line react/jsx-no-literals -- test text, not a user-facing string */}
      <button type="button" onClick={() => void submit()}>
        Submit parent
      </button>
    </>
  );
};

test('an enclosing record form never holds the grid rows', async () => {
  stubGrid();
  const onSubmit = vi.fn<(submission: Submission) => Promise<void>>(() => Promise.resolve());
  renderGrid(ROWS_FIELD, (grid) => (
    <FormStateProvider defaultValues={{ Title: 'Parent' }} onSubmit={onSubmit}>
      {grid}
      <ParentProbe />
    </FormStateProvider>
  ));
  await waitForRows(20);
  await userEvent.type(textCell('Title', 'Row 1'), 'x');
  expect(screen.getByText('parent clean:')).toBeTruthy();
  isDirty();
  await userEvent.click(screen.getByRole('button', { name: 'Submit parent' }));
  await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
  const [submission] = onSubmit.mock.calls[0];
  expect(submission.dirtyNames).toEqual([]);
  expect(Object.keys(submission.values).filter((key) => key.startsWith('row:'))).toEqual([]);
});

test.each([
  { name: 'a read-only recorded field', field: READONLY_ROWS },
  {
    name: 'a read-only flag on an editable relation',
    field: withRelation(ROWS_FIELD, { readOnly: true }),
  },
  {
    name: 'a relation with no editable columns',
    field: withRelation(ROWS_FIELD, { editable: [] }),
  },
])('$name shows the editable columns as plain text', async ({ field }) => {
  stubGrid();
  renderGrid(field);
  await waitForRows(20);
  expect(screen.queryAllByRole('textbox')).toHaveLength(0);
  expect(screen.queryAllByRole('spinbutton')).toHaveLength(0);
  expect(screen.queryAllByRole('button', { name: 'Save changes' })).toHaveLength(0);
  expect(screen.queryAllByRole('button', { name: 'Discard changes' })).toHaveLength(0);
  // A read-only grid has no selection cell, so the Title cell is found by its text
  const texts = within(bodyRows()[0])
    .getAllByRole('cell')
    .map((cell) => cell.textContent);
  expect(texts.slice(texts.indexOf('Row 1'), texts.indexOf('Row 1') + 2)).toEqual(['Row 1', '1']);
});

test('an editable grid keeps its other row actions', async () => {
  stubGrid();
  renderGrid(ROWS_FIELD);
  await waitForRows(20);
  const row = within(bodyRows()[0]);
  expect(row.getByRole('textbox', { name: 'Title Row 1' })).toBeTruthy();
  for (const name of ['Edit', 'Delete', 'Move up', 'Move down']) {
    expect(row.getByRole('button', { name })).toBeTruthy();
  }
  expect(row.getByRole('checkbox', { name: 'Row 1' })).toBeTruthy();
});

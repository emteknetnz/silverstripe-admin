import { cleanup, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { API_URL, ROOT, json } from '../../../../esm/tests/shellHarness';
import { configureApi } from '../../../../lib/api/api';
import type { Submission } from '../../../../lib/form/context';
import { DirtyRegistryProvider } from '../../../../lib/form/dirty';
import { FormStateProvider } from '../../../../lib/form/FormStateProvider';
import { useFormState } from '../../../../lib/form/hooks';
import { RegistryProbe, answerKey } from '../../tests/recordHarness';
import {
  BATCH_422,
  BATCH_OK,
  LIST_101,
  NOT_FOUND_ROW,
  PAGE_2,
  READONLY_ROWS,
  ROWS_FIELD,
  ROWS_LIST,
  ROWS_URL,
  bodyRows,
  discardButton,
  goTo,
  isClean,
  isDirty,
  numberCell,
  patches,
  renderEditable,
  renderGrid,
  replaceText,
  rowsAfterEdit,
  saveButton,
  saveRowOneInDialog,
  shownError,
  sortedItems,
  stubEditDialog,
  stubGrid,
  stubRemoval,
  textCell,
  waitForRows,
  withRelation,
} from './batchEditHarness';

beforeEach(() => {
  window.history.replaceState(null, '', '/admin/elsewhere?keep=1');
  configureApi({ apiUrl: API_URL, csrfToken: ROOT.csrfToken, baseUrl: ROOT.config.baseUrl });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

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
  let isSaved = false;
  const calls = stubGrid(
    () => {
      isSaved = true;
      return json(200, BATCH_OK);
    },
    (offset) => {
      if (!isSaved) return offset === '20' ? PAGE_2 : ROWS_LIST;
      return offset === '20'
        ? {
            ...PAGE_2,
            items: PAGE_2.items.map((item) => (item.ID === 21 ? { ...item, Price: 99.5 } : item)),
          }
        : {
            ...ROWS_LIST,
            items: ROWS_LIST.items.map((item) =>
              item.ID === 1 ? { ...item, Title: 'Row 1 changed' } : item,
            ),
          };
    },
  );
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

test('after the Edit dialog saves a new Title, the batch cell shows it, clean, and Discard keeps it', async () => {
  const api = stubEditDialog(rowsAfterEdit());
  await renderEditable();
  await waitForRows(20);
  await saveRowOneInDialog(api);
  expect(await screen.findByRole('textbox', { name: 'Title Row 1 edited' })).toHaveProperty(
    'value',
    'Row 1 edited',
  );
  isClean();
  await userEvent.click(discardButton());
  expect(screen.getByRole('textbox', { name: 'Title Row 1 edited' })).toHaveProperty(
    'value',
    'Row 1 edited',
  );
  isClean();
  expect(api.callsTo('PATCH', ROWS_URL)).toHaveLength(0);
});

test('a dirty cell keeps its edit through the list read after an Edit dialog save', async () => {
  const api = stubEditDialog(rowsAfterEdit({ 2: { Price: 7 } }));
  await renderEditable();
  await waitForRows(20);
  await replaceText(numberCell('Price', 'Row 2'), '50');
  await saveRowOneInDialog(api);
  expect(numberCell('Price', 'Row 2')).toHaveProperty('value', '50');
  isDirty();
  await userEvent.click(saveButton());
  await waitFor(() => expect(api.callsTo('PATCH', ROWS_URL)).toHaveLength(1));
  expect(sortedItems(api.callsTo('PATCH', ROWS_URL)[0])).toEqual([{ ID: 2, Price: 50 }]);
});

test('after a dirty row is deleted, Save changes is inactive and a later save sends no removed row', async () => {
  const api = stubRemoval({});
  renderGrid(ROWS_FIELD);
  await waitForRows(20);
  await replaceText(numberCell('Price', 'Row 1'), '99');
  isDirty();
  await userEvent.click(within(bodyRows()[0]).getByRole('button', { name: 'Delete' }));
  await userEvent.click(screen.getByRole('button', { name: 'Confirm delete' }));
  await waitForRows(19);
  await waitFor(isClean);
  await replaceText(textCell('Title', 'Row 2'), 'Edited 2');
  await userEvent.click(saveButton());
  await waitFor(() => expect(api.callsTo('PATCH', ROWS_URL)).toHaveLength(1));
  expect(api.callsTo('DELETE', `${ROWS_URL}/1`)).toHaveLength(1);
  expect(api.calls.filter((call) => call.method === 'DELETE')).toHaveLength(1);
  expect(sortedItems(api.callsTo('PATCH', ROWS_URL)[0])).toEqual([{ ID: 2, Title: 'Edited 2' }]);
});

test('a bulk delete drops the fields of the removed rows only', async () => {
  const api = stubRemoval({
    [answerKey('DELETE', `${ROWS_URL}/2`)]: () => json(404, NOT_FOUND_ROW),
  });
  renderGrid(ROWS_FIELD);
  await waitForRows(20);
  await replaceText(numberCell('Price', 'Row 1'), '99');
  await replaceText(numberCell('Price', 'Row 2'), '98');
  await userEvent.click(screen.getByRole('checkbox', { name: 'Row 1' }));
  await userEvent.click(screen.getByRole('checkbox', { name: 'Row 2' }));
  await userEvent.click(screen.getByRole('button', { name: 'Delete selected' }));
  await userEvent.click(screen.getByRole('button', { name: 'Confirm delete selected' }));
  await waitForRows(19);
  expect(numberCell('Price', 'Row 2')).toHaveProperty('value', '98');
  isDirty();
  await userEvent.click(saveButton());
  await waitFor(() => expect(api.callsTo('PATCH', ROWS_URL)).toHaveLength(1));
  expect(sortedItems(api.callsTo('PATCH', ROWS_URL)[0])).toEqual([{ ID: 2, Price: 98 }]);
});

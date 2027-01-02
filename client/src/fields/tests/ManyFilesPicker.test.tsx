import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, test, vi } from 'vitest';
import { flush, json } from '../../esm/tests/shellHarness';
import { A, B, C } from '../../lib/upload/tests/uploadHarness';
import {
  CHOOSE,
  FIELD_ID,
  LABEL,
  NOT_ALLOWED,
  UPLOAD_URL,
  chooseFiles,
  chooseInDialog,
  clickInDialog,
  getFileInput,
  getRemove,
  openDialog,
  picker,
  queryChoose,
  queryFileInput,
  readError,
  renderFiles,
  rowOf,
  selectedOf,
  textFile,
  type FilesOptions,
} from './manyFilesHarness';

afterEach(() => {
  cleanup();
  document.getElementById('ss-boot')?.remove();
  vi.unstubAllGlobals();
});

const REFUSAL = 'Extension is not allowed';
const FILES_GET = 'GET /admin/api/assets/files';
const full = (count: number) => `This field takes no more than ${count} file(s).`;
const tooMany = (count: number) => `You can choose ${count} more file(s).`;

const srcOf = (title: string) => rowOf(title).querySelector('img')?.getAttribute('src');

const withThree: FilesOptions = {
  values: { Files: [2, 5, 9], Note: '' },
  picker: { selected: selectedOf([2, 5, 9]) },
};

const renderReady = async (options: FilesOptions = {}) => {
  const view = renderFiles(options);
  await flush();
  return view;
};

const alertTexts = () => screen.queryAllByRole('alert').map((alert) => alert.textContent);

const focused = () => document.activeElement;

const expectFull = (count: number) =>
  expect(screen.getByText(full(count)).closest('[role="status"]')).not.toBeNull();

test('each file shows with its picture, its title and a Remove of its own', async () => {
  const view = await renderReady({ describedBy: 'extra-desc' });
  expect(await screen.findByText('First')).toBeTruthy();
  await waitFor(() => expect(srcOf('First')).toBe('/thumb-2.png'));
  expect(srcOf('Second')).toBe('/thumb-5.png');
  expect(
    rowOf('First').compareDocumentPosition(rowOf('Second')) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  for (const title of ['First', 'Second']) {
    expect(getRemove(title).textContent).toBe('Remove');
  }
  const input = getFileInput();
  expect(input.type).toBe('file');
  expect(input.multiple).toBe(true);
  expect(input.id).toBe(FIELD_ID);
  expect(input.getAttribute('aria-describedby')).toContain('extra-desc');
  expect(queryChoose()).not.toBeNull();
  expect(view.stub.urls().sort()).toEqual([`${FILES_GET}/2`, `${FILES_GET}/5`]);
  await view.send();
  expect(view.submitted()[0]?.dirtyNames).toEqual([]);
});

test('an empty field shows no file and reads nothing', async () => {
  const view = await renderReady({
    values: { Files: [], Note: '' },
    picker: { selected: [] },
  });
  expect(getFileInput().multiple).toBe(true);
  expect(screen.queryAllByRole('listitem')).toHaveLength(0);
  expect(screen.queryAllByRole('button', { name: /^Remove/ })).toHaveLength(0);
  expect(view.stub.calls).toHaveLength(0);
});

test.each([
  {
    name: 'the middle file',
    remove: 'Second',
    options: {},
    value: [2, 9],
    focus: () => getRemove('Poster'),
  },
  {
    name: 'the last file',
    remove: 'Poster',
    options: {},
    value: [2, 5],
    focus: () => getFileInput(),
  },
  {
    name: 'the last file of a field that takes no upload',
    remove: 'Poster',
    options: { picker: { canUpload: false } },
    value: [2, 5],
    focus: () => screen.getByRole('button', { name: CHOOSE }),
  },
  {
    name: 'the last file of a field with no upload and no chooser',
    remove: 'Poster',
    options: { picker: { canUpload: false }, hasChooser: false },
    value: [2, 5],
    focus: () => getRemove('First'),
  },
])('Remove of $name takes it out and moves the focus', async (row) => {
  const view = await renderReady({
    ...withThree,
    ...row.options,
    picker: { ...withThree.picker, ...row.options.picker },
  });
  await screen.findByText(row.remove);
  await userEvent.click(getRemove(row.remove));
  expect(focused()).toBe(row.focus());
  expect(screen.queryByText(row.remove)).toBeNull();
  expect(await view.send()).toEqual(row.value);
  expect(view.stub.urls().sort()).toEqual([`${FILES_GET}/2`, `${FILES_GET}/5`, `${FILES_GET}/9`]);
});

test.each([
  { name: 'read-only', readOnly: true, disabled: false },
  { name: 'disabled', readOnly: false, disabled: true },
])('a full $name field shows the files and offers nothing', async ({ readOnly, disabled }) => {
  await renderReady({ readOnly, disabled, picker: { maxFiles: 2 } });
  expect(await screen.findByText('First')).toBeTruthy();
  expect(screen.getByText('Second')).toBeTruthy();
  expect(within(picker()).queryAllByRole('button')).toHaveLength(0);
  expect(queryFileInput()).toBeNull();
  expect(screen.queryByText(/This field takes no more than/)).toBeNull();
});

test('each chosen file is sent to the address of the field, and a refused one stops no other', async () => {
  const view = await renderReady();
  await chooseFiles(A, B, C);
  await flush();
  expect(view.stub.posts().map((call) => call.url)).toEqual([UPLOAD_URL, UPLOAD_URL, UPLOAD_URL]);
  expect(screen.getAllByText('Uploading...')).toHaveLength(3);
  expect(picker().querySelector(':disabled, [aria-disabled="true"]')).toBeNull();
  await view.stub.refuse(B, REFUSAL);
  await view.stub.succeed(A);
  await view.stub.succeed(C);
  const line = rowOf(B);
  expect(within(line).getByRole('alert').textContent).toBe(REFUSAL);
  await waitFor(() => expect(srcOf('Title A')).toBe('/thumb-11.png'));
  expect(srcOf('Title C')).toBe('/thumb-13.png');
  expect(view.stub.urls()).not.toContain(`${FILES_GET}/11`);
  expect(view.stub.urls()).not.toContain(`${FILES_GET}/13`);
  await userEvent.click(within(line).getByRole('button', { name: 'Remove' }));
  expect(screen.queryByText(B)).toBeNull();
  expect(await view.send()).toEqual([2, 5, 11, 13]);
});

test('a full field has no input and no button until a file is removed', async () => {
  await renderReady({ picker: { maxFiles: 2 } });
  await screen.findByText('Second');
  expect(queryFileInput()).toBeNull();
  expect(queryChoose()).toBeNull();
  expectFull(2);
  await userEvent.click(getRemove('Second'));
  expect(queryChoose()).not.toBeNull();
  expect(screen.queryByText(full(2))).toBeNull();
  expect(focused()).toBe(getFileInput());
});

test('with too many chosen files none is sent, with a message', async () => {
  const view = await renderReady({ picker: { maxFiles: 3 } });
  await chooseFiles(A, B);
  await flush();
  expect(view.stub.posts()).toHaveLength(0);
  expect(screen.queryByText('Uploading...')).toBeNull();
  expect(alertTexts()).toEqual([tooMany(1)]);
  await chooseFiles(A);
  await view.stub.succeed(A);
  expect(view.stub.posts()).toHaveLength(1);
  expect(alertTexts()).toEqual([]);
  expect(await view.send()).toEqual([2, 5, 11]);
});

test('a running upload counts against the limit, and a refused one does not', async () => {
  const view = await renderReady({ picker: { maxFiles: 3 } });
  await chooseFiles(A);
  await chooseFiles(B);
  await flush();
  expect(view.stub.posts()).toHaveLength(1);
  expect(alertTexts()).toContain(tooMany(0));
  expect(queryFileInput()).not.toBeNull();
  const dialog = await openDialog();
  expect(view.given.at(-1)?.maxFiles).toBe(0);
  await clickInDialog(dialog, 'Cancel');
  await view.stub.refuse(A, REFUSAL);
  await chooseFiles(B);
  await flush();
  expect(view.stub.names()).toEqual([A, B]);
});

test('the dialog gets the facts of the field, and a choice is added', async () => {
  const view = await renderReady({ picker: { maxFiles: 5 } });
  await screen.findByText('First');
  const button = screen.getByRole('button', { name: CHOOSE });
  let dialog = await openDialog();
  expect(view.given.at(-1)).toMatchObject({
    folderId: 3,
    isMultiple: true,
    extensions: ['png', 'txt'],
    maxFiles: 3,
    chosenIds: [2, 5],
  });
  await clickInDialog(dialog, 'Choose poster and banner');
  await waitFor(() => expect(focused()).toBe(button));
  dialog = await openDialog();
  expect(view.given.at(-1)).toMatchObject({ maxFiles: 1, chosenIds: [2, 5, 9, 10] });
  await clickInDialog(dialog, 'Choose second');
  await waitFor(() => expect(focused()).toBe(button));
  expect(screen.getByText('Poster')).toBeTruthy();
  expect(screen.getByText('Banner')).toBeTruthy();
  expect(await view.send()).toEqual([2, 5, 9, 10]);
});

test('with no limit the dialog gets none', async () => {
  const view = await renderReady();
  await openDialog();
  expect(view.given.at(-1)).toMatchObject({ maxFiles: null, isMultiple: true });
});

test('a choice that an upload made too large is not taken', async () => {
  const view = await renderReady({ picker: { maxFiles: 4 } });
  const dialog = await openDialog();
  const input = queryFileInput();
  expect(input).not.toBeNull();
  fireEvent.change(input!, { target: { files: [textFile(A)] } });
  await view.stub.succeed(A);
  await clickInDialog(dialog, 'Choose poster and banner');
  await flush();
  expect(alertTexts()).toContain(tooMany(1));
  expect(screen.queryByText('Poster')).toBeNull();
  expect(screen.queryByText('Banner')).toBeNull();
  expect(await view.send()).toEqual([2, 5, 11]);
});

test('a file with no known title can still be removed', async () => {
  const view = await renderReady({
    values: { Files: [2, 77], Note: '' },
    picker: { selected: selectedOf([2]) },
    answers: { [`${FILES_GET}/77`]: () => json(404, readError()) },
  });
  expect(await screen.findByText('File 77')).toBeTruthy();
  expect(rowOf('File 77').querySelector('img')).toBeNull();
  await userEvent.click(getRemove('File 77'));
  expect(await view.send()).toEqual([2]);
});

const getCancel = () => screen.getByRole('button', { name: 'Cancel upload' });

const uploadOver = async (view: ReturnType<typeof renderFiles>, focus: () => HTMLElement) => {
  await chooseFiles(A);
  await flush();
  act(() => focus().focus());
  await view.stub.succeed(A);
};

test.each([
  {
    name: 'an upload with the focus on the file input',
    fill: (view: ReturnType<typeof renderFiles>) => uploadOver(view, getFileInput),
    focus: () => getRemove('First'),
  },
  {
    name: 'an upload with the focus on "Choose existing"',
    fill: (view: ReturnType<typeof renderFiles>) =>
      uploadOver(view, () => screen.getByRole('button', { name: CHOOSE })),
    focus: () => getRemove('First'),
  },
  {
    name: 'an upload with the focus on its "Cancel upload"',
    fill: (view: ReturnType<typeof renderFiles>) => uploadOver(view, getCancel),
    focus: () => getRemove('First'),
  },
  {
    name: 'an upload with the focus beside the field',
    fill: (view: ReturnType<typeof renderFiles>) =>
      uploadOver(view, () => screen.getByRole('textbox', { name: 'Note' })),
    focus: () => screen.getByRole('textbox', { name: 'Note' }),
  },
  {
    name: 'a choice in the dialog',
    fill: () => chooseInDialog('Choose poster'),
    focus: () => getRemove('First'),
  },
])('the focus stays in the page when $name fills the field', async ({ fill, focus }) => {
  const view = await renderReady({ picker: { maxFiles: 3 } });
  await screen.findByText('First');
  await fill(view);
  await flush();
  expectFull(3);
  expect(focused()).toBe(focus());
});

test.each([
  {
    name: 'is cancelled',
    end: () => userEvent.click(getCancel()),
  },
  {
    name: 'was refused and is removed',
    end: async (view: ReturnType<typeof renderFiles>) => {
      await view.stub.refuse(A, REFUSAL);
      await userEvent.click(within(rowOf(A)).getByRole('button', { name: 'Remove' }));
    },
  },
  {
    name: 'is stored',
    end: async (view: ReturnType<typeof renderFiles>) => {
      act(() => getCancel().focus());
      await view.stub.succeed(A);
    },
  },
])('the focus goes to the file input when the line of an upload $name', async ({ end }) => {
  const view = await renderReady();
  await chooseFiles(A);
  await flush();
  await end(view);
  await flush();
  expect(screen.queryByText(A)).toBeNull();
  expect(focused()).toBe(getFileInput());
});

test('changed props show at once', async () => {
  const view = await renderReady();
  await screen.findByText('First');
  view.renderAgain({ picker: { maxFiles: 2 } });
  expectFull(2);
  expect(queryFileInput()).toBeNull();
  expect(screen.getByText('First')).toBeTruthy();
  view.renderAgain({ picker: { maxFiles: 3 }, readOnly: true });
  expect(within(picker()).queryAllByRole('button')).toHaveLength(0);
  expect(screen.getByText('Second')).toBeTruthy();
  view.renderAgain({ picker: { maxFiles: 3, canUpload: false }, readOnly: false });
  expect(queryFileInput()).toBeNull();
  expect(screen.getByRole('button', { name: CHOOSE }).id).toBe(FIELD_ID);
  expect(screen.getByText('First')).toBeTruthy();
  expect(screen.getByText('Second')).toBeTruthy();
});

test.each([
  { name: 'no limit', options: {}, control: () => getFileInput() },
  {
    name: 'no upload',
    options: { picker: { canUpload: false } },
    control: () => screen.getByRole('button', { name: CHOOSE }),
  },
  { name: 'a full field', options: { picker: { maxFiles: 2 } }, control: () => getRemove('First') },
])('a refused save has a control to focus with $name', async ({ name, options, control }) => {
  await renderReady({
    ...options,
    describedBy: 'extra-desc',
    onSubmit: () =>
      Promise.resolve({
        errors: [
          { type: 'error', code: 'value_not_allowed', field: 'Files', value: NOT_ALLOWED, id: 1 },
        ],
      }),
  });
  await screen.findByText('First');
  await userEvent.click(screen.getByRole('button', { name: 'Send' }));
  await waitFor(() => expect(screen.queryAllByText(NOT_ALLOWED).length).toBeGreaterThan(0));
  const invalid = picker().querySelectorAll('[aria-invalid="true"]');
  expect(invalid).toHaveLength(1);
  expect(invalid[0]).toBe(control());
  expect(invalid[0]?.getAttribute('aria-describedby')).toContain('extra-desc');
  if (name === 'a full field') {
    expect(getRemove('First').id).not.toBe(FIELD_ID);
    await userEvent.click(screen.getByText(LABEL, { selector: 'label' }));
    expect(screen.getByText('First')).toBeTruthy();
    expect(screen.getByText('Second')).toBeTruthy();
  }
});

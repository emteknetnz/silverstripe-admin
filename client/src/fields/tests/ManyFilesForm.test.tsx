/* eslint-disable react/jsx-no-literals -- test text, not a user-facing string */
/* eslint-disable @typescript-eslint/no-unsafe-type-assertion -- the fake server builds and reads JSON bodies */
import { act, cleanup, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, test, vi } from 'vitest';
import {
  clickOpen,
  mountShell,
  pressEscape,
  waitForFocusIn,
} from '../../containers/AdminShell/tests/modalHostHarness';
import { RefreshAction, renderHeld } from '../../containers/AdminShell/tests/recordActionsHarness';
import {
  EDIT,
  RECORD,
  RECORD_URL,
  SCHEMA_URL,
  answerKey,
  findField,
  pathOf,
  seedFieldFiles,
} from '../../containers/AdminShell/tests/recordHarness';
import type { ApiRecord, FieldState, FormField, FormSchemaAnswer } from '../../contract/types';
import { flush, json } from '../../esm/tests/shellHarness';
import type { FormValues } from '../../lib/form/context';
import { A, B, C, D } from '../../lib/upload/tests/uploadHarness';
import { getFixtureField } from './fixtureField';
import {
  CHOOSE,
  NOT_ALLOWED,
  chooseFiles,
  chooseInDialog,
  clickInDialog,
  createField,
  createPicker,
  getFileInput,
  getRemove,
  openDialog,
  prepareForm,
  renderFiles,
  rowOf,
  rowsOf,
  selectedOf,
  stubFiles,
  textFile,
  type FilesOptions,
} from './manyFilesHarness';

afterEach(() => {
  cleanup();
  document.getElementById('ss-boot')?.remove();
  vi.unstubAllGlobals();
  // The record form writes its open tab to the URL, where the next test would find it
  window.history.replaceState(null, '', '/');
});

const REFUSAL = 'Extension is not allowed';

const oneFile: FilesOptions = {
  values: { Files: [2], Note: '' },
  picker: { selected: selectedOf([2]) },
};

const renderReady = async (options: FilesOptions = {}) => {
  const view = renderFiles(options);
  await flush();
  return view;
};

const clickSend = () => userEvent.click(screen.getByRole('button', { name: 'Send' }));

const lastValue = (view: ReturnType<typeof renderFiles>) => view.submitted().at(-1)?.values.Files;

const noteBox = () => screen.getByRole('textbox', { name: 'Note' });

const sorted = (value: unknown) =>
  Array.isArray(value) ? (value as unknown[]).map(Number).sort((a, b) => a - b) : value;

test('two uploads that end out of order both stay in the value', async () => {
  const view = await renderReady(oneFile);
  await chooseFiles(A);
  await chooseFiles(B);
  await flush();
  expect(view.stub.names()).toEqual([A, B]);
  await view.stub.succeed(B);
  await view.stub.succeed(A);
  expect(screen.getByText('Title A')).toBeTruthy();
  expect(screen.getByText('Title B')).toBeTruthy();
  expect(await view.send()).toEqual([2, 12, 11]);
});

test('two uploads that end at the same moment both stay in the value', async () => {
  const view = await renderReady(oneFile);
  await chooseFiles(A, B);
  await flush();
  expect(view.stub.names()).toEqual([A, B]);
  await act(async () => {
    view.stub.release(A);
    view.stub.release(B);
    await new Promise((resolve) => setTimeout(resolve, 20));
  });
  await flush();
  expect(sorted(await view.send())).toEqual([2, 11, 12]);
});

test('a removal and a choice during an upload stay', async () => {
  const view = await renderReady();
  await screen.findByText('First');
  await chooseFiles(A);
  await userEvent.click(getRemove('First'));
  await chooseInDialog('Choose poster');
  act(() => noteBox().focus());
  await view.stub.succeed(A);
  expect(document.activeElement).toBe(noteBox());
  expect(screen.queryByText('First')).toBeNull();
  expect(await view.send()).toEqual([5, 9, 11]);
});

test('a cancelled upload is not added and holds no save', async () => {
  const view = await renderReady(oneFile);
  await chooseFiles(A, B);
  await flush();
  await userEvent.click(within(rowOf(A)).getByRole('button', { name: 'Cancel upload' }));
  await view.stub.succeed(B);
  await clickSend();
  await waitFor(() => expect(view.submit).toHaveBeenCalledTimes(1));
  expect(view.stub.isOpen(A)).toBe(true);
  expect(lastValue(view)).toEqual([2, 12]);
  await view.stub.succeed(A);
  expect(screen.queryByText('Title A')).toBeNull();
  expect(await view.send()).toEqual([2, 12]);
});

test('a save waits for every upload', async () => {
  const view = await renderReady(oneFile);
  await chooseFiles(A, B, C, D);
  await flush();
  expect(view.stub.names()).toEqual([A, B, C]);
  await clickSend();
  for (const name of [A, B, C]) {
    await view.stub.succeed(name);
    await flush();
  }
  expect(view.submit).not.toHaveBeenCalled();
  await view.stub.succeed(D);
  await waitFor(() => expect(view.submit).toHaveBeenCalledTimes(1));
  expect(lastValue(view)).toEqual([2, 11, 12, 13, 14]);
});

test('an upload refused while the save waits stops that save, and the next one sends the rest', async () => {
  const view = await renderReady(oneFile);
  await chooseFiles(A, B);
  await flush();
  expect(view.stub.names()).toEqual([A, B]);
  await clickSend();
  await view.stub.refuse(A, REFUSAL);
  await view.stub.succeed(B);
  await flush();
  expect(view.submit).not.toHaveBeenCalled();
  expect(within(rowOf(A)).getByRole('alert').textContent).toBe(REFUSAL);
  expect(await view.send()).toEqual([2, 12]);
});

test('an upload that was refused before the save does not stop it', async () => {
  const view = await renderReady(oneFile);
  await chooseFiles(A, B);
  await flush();
  expect(view.stub.names()).toEqual([A, B]);
  await view.stub.refuse(A, REFUSAL);
  await clickSend();
  await view.stub.succeed(B);
  await waitFor(() => expect(view.submit).toHaveBeenCalledTimes(1));
  await flush();
  expect(view.submit).toHaveBeenCalledTimes(1);
  expect(lastValue(view)).toEqual([2, 12]);
});

test.each([
  { end: 'succeeds', isRefused: false },
  { end: 'is refused', isRefused: true },
])('an upload that $end after the form has gone does nothing', async ({ isRefused }) => {
  const view = await renderReady(oneFile);
  await chooseFiles(A, B);
  await flush();
  expect(view.stub.posts()).toHaveLength(2);
  view.unmount();
  await (isRefused ? view.stub.refuse(A, REFUSAL) : view.stub.succeed(A));
  await view.stub.succeed(B);
  const again = await renderReady({ ...oneFile, files: view.stub });
  expect(await screen.findByText('First')).toBeTruthy();
  expect(screen.queryByText(/Title [AB]/)).toBeNull();
  expect(view.submit).not.toHaveBeenCalled();
  expect(again.submit).not.toHaveBeenCalled();
  expect(view.stub.posts()).toHaveLength(2);
});

test('a refused save keeps the files, and the retry sends the next state', async () => {
  let calls = 0;
  const view = await renderReady({
    onSubmit: () =>
      Promise.resolve(
        calls++ === 0
          ? {
              errors: [
                {
                  type: 'error',
                  code: 'value_not_allowed',
                  field: 'Files',
                  value: NOT_ALLOWED,
                  id: 1,
                },
              ],
            }
          : undefined,
      ),
  });
  await chooseFiles(A);
  await view.stub.succeed(A);
  await view.send();
  await waitFor(() => expect(screen.queryAllByText(NOT_ALLOWED).length).toBeGreaterThan(0));
  expect(screen.getByText('Title A')).toBeTruthy();
  await userEvent.click(getRemove('Title A'));
  await chooseFiles(B);
  await view.stub.succeed(B);
  await view.send();
  expect(view.submitted().map(({ values }) => values.Files)).toEqual([
    [2, 5, 11],
    [2, 5, 12],
  ]);
});

const toFilesField = (ids: number[]): { field: FormField; state: Omit<FieldState, 'id'> } => {
  const { state } = getFixtureField('ImageID');
  return {
    field: createField(createPicker({ selected: selectedOf(ids) }, true)),
    state: { ...state, name: 'Files', value: ids, data: [] as unknown as FieldState['data'] },
  };
};

/** The recorded edit schema with the field `Files` holding these files */
const schemaWith = (ids: number[], etag: string): FormSchemaAnswer => {
  const copy = structuredClone(EDIT);
  const { field, state } = toFilesField(ids);
  const leaf = findField(copy.schema.fields, 'Files');
  if (leaf) {
    const id = leaf.id;
    Object.assign(leaf, field, { id });
    copy.state.fields = copy.state.fields.map((entry) =>
      entry.id === id ? { ...state, id } : entry,
    );
  } else {
    const tab = findField(copy.schema.fields, 'Kinds');
    if (!tab?.children) {
      throw new Error('The fixture has no tab Kinds');
    }
    tab.children.push(field);
    copy.state.fields.push({ ...state, id: field.id });
  }
  return { ...copy, etag };
};

/** A fake server over one record, which `stored` holds */
const fakeRecord = (initial: number[]) => {
  const stored = { files: initial, etag: '"f1"' };
  let writes = 0;
  const recordAnswer = (): ApiRecord => ({
    ...RECORD,
    Files: stored.files,
    meta: { ...RECORD.meta, etag: stored.etag },
  });
  const stub = stubFiles({
    [answerKey('GET', RECORD_URL)]: () => json(200, recordAnswer()),
    [answerKey('GET', SCHEMA_URL)]: () => json(200, schemaWith(stored.files, stored.etag)),
    [answerKey('PATCH', RECORD_URL)]: (body) => {
      const sent = (body as { Files?: number[] }).Files;
      if (sent) {
        stored.files = [...sent].sort((a, b) => b - a);
      }
      writes += 1;
      stored.etag = `"w${writes}"`;
      return json(200, recordAnswer());
    },
  });
  const countOf = (method: string, url: string) =>
    stub.calls.filter((call) => call.method === method && call.path === pathOf(url)).length;
  return {
    stub,
    schema: schemaWith(initial, stored.etag),
    store: (files: number[]) => {
      stored.files = files;
      stored.etag = '"s2"';
    },
    schemaReads: () => countOf('GET', SCHEMA_URL),
    patches: () =>
      stub.calls.filter((call) => call.method === 'PATCH').map((call) => call.body as FormValues),
  };
};

const openRecord = async (initial: number[]) => {
  const server = fakeRecord(initial);
  await seedFieldFiles(server.schema);
  renderHeld({ recordUrl: RECORD_URL, recordActions: RefreshAction });
  await userEvent.click(await screen.findByRole('tab', { name: 'Kinds' }));
  await waitFor(() => expect(rowsOf('Second')).toHaveLength(1));
  return server;
};

const refreshForm = async (server: ReturnType<typeof fakeRecord>) => {
  const before = server.schemaReads();
  await userEvent.click(screen.getByRole('button', { name: 'Refresh record' }));
  await waitFor(() => expect(server.schemaReads()).toBe(before + 1));
  await flush();
};

const clickSave = () => userEvent.click(screen.getByRole('button', { name: /^Saved?$/ }));

test.each([
  {
    name: 'a clean field follows the record',
    isEdited: false,
    stored: [2, 9],
  },
  {
    name: 'an open edit stays',
    isEdited: true,
    stored: [2, 5, 9],
  },
])('after a reread $name', async ({ isEdited, stored }) => {
  const server = await openRecord([2, 5]);
  if (isEdited) {
    await userEvent.click(getRemove('Second'));
  }
  server.store(stored);
  await refreshForm(server);
  if (isEdited) {
    expect(screen.queryByText('Second')).toBeNull();
    await clickSave();
    await waitFor(() => expect(server.patches()).toHaveLength(1));
    await flush();
    expect(server.patches()[0].Files).toEqual([2]);
  } else {
    expect(await screen.findByText('Poster')).toBeTruthy();
    expect(screen.queryByText('Second')).toBeNull();
  }
});

const saveAndReread = async (server: ReturnType<typeof fakeRecord>, count: number) => {
  const before = server.schemaReads();
  await clickSave();
  await waitFor(() => expect(server.patches()).toHaveLength(count));
  await waitFor(() => expect(server.schemaReads()).toBe(before + 1));
  await flush();
};

test('a second save sends the second change only, whatever order the server answers in', async () => {
  const server = await openRecord([2, 5]);
  await chooseFiles(A);
  await server.stub.succeed(A);
  await saveAndReread(server, 1);
  expect(server.patches()[0].Files).toEqual([2, 5, 11]);
  for (const title of ['First', 'Second', 'Title A']) {
    expect(rowsOf(title)).toHaveLength(1);
  }
  await clickSave();
  await flush();
  expect(server.patches()).toHaveLength(1);
  await chooseFiles(B);
  await server.stub.succeed(B);
  await saveAndReread(server, 2);
  expect(Object.keys(server.patches()[1])).toEqual(['Files']);
  expect(sorted(server.patches()[1].Files)).toEqual([2, 5, 11, 12]);
  for (const title of ['First', 'Second', 'Title A', 'Title B']) {
    expect(rowsOf(title)).toHaveLength(1);
  }
  expect(server.stub.names()).toEqual([A, B]);
});

test('in a dialog, the field works and Escape closes the gallery alone', async () => {
  const { Form, stub, submit } = prepareForm();
  const EditRow = () => <Form />;
  const shell = mountShell(EditRow, {}, { title: 'Edit row' });
  const editRow = await clickOpen(shell, 'Edit row');
  await within(editRow).findByText('First');
  await userEvent.upload(getFileInput(), textFile(A));
  const button = within(editRow).getByRole('button', { name: CHOOSE });
  const dialog = await openDialog(button);
  await waitForFocusIn(dialog);
  pressEscape();
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Choose existing' })).toBeNull());
  expect(screen.getByRole('dialog', { name: 'Edit row' })).toBe(editRow);
  await waitFor(() => expect(document.activeElement).toBe(button));
  await stub.succeed(A);
  expect(within(editRow).getByText('Title A')).toBeTruthy();
  await clickInDialog(await openDialog(button), 'Choose poster');
  await userEvent.click(within(editRow).getByRole('button', { name: 'Send' }));
  await waitFor(() => expect(submit).toHaveBeenCalledTimes(1));
  expect(submit.mock.calls[0][0].values.Files).toEqual([2, 5, 11, 9]);
});

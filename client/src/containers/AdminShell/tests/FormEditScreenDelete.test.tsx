import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, test, vi } from 'vitest';
import type { ApiRecord } from '../../../contract/types';
import { ROOT, flush } from '../../../esm/tests/shellHarness';
import { getFixtureField } from '../../../fields/tests/fixtureField';
import {
  CLASS_NAME,
  CREATE_URL,
  EDIT,
  NEW,
  RECORD,
  RECORD_URL,
  RegistryProbe,
  answer,
  answerKey,
  createAnswers,
  editAnswers,
  renderEdit,
  seedFieldFiles,
  stubApi,
  type Answers,
} from './recordHarness';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const TITLE = getFixtureField('Title');

const GET_RECORD = answerKey('GET', RECORD_URL);
const DELETE_RECORD = answerKey('DELETE', RECORD_URL);

const open = async (
  overrides: Answers = {},
  extra?: Parameters<typeof renderEdit>[1],
  onDeleted: () => void = vi.fn(),
) => {
  await seedFieldFiles(EDIT);
  const api = stubApi({ ...editAnswers(), ...overrides });
  const onSaved = vi.fn();
  renderEdit({ recordUrl: RECORD_URL, onSaved, onDeleted }, extra);
  const titleBox = await screen.findByRole<HTMLInputElement>('textbox', { name: TITLE.title });
  return { api, onSaved, onDeleted, titleBox };
};

test('Delete shows when meta.can.delete is true, asks first, and Cancel sends nothing', async () => {
  const onDeleted = vi.fn();
  const { api } = await open({}, undefined, onDeleted);
  expect(screen.getAllByRole('button', { name: 'Delete' })).toHaveLength(1);
  expect(screen.queryByRole('dialog')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
  const dialog = await screen.findByRole('dialog');
  expect(within(dialog).getByText('Delete this record?')).toBeTruthy();
  expect(within(dialog).getByRole('button', { name: 'Delete' })).toBeTruthy();
  fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(api.calls.filter((call) => call.method === 'DELETE')).toEqual([]);
  expect(onDeleted).not.toHaveBeenCalled();
  await waitFor(() => expect(api.calls).toHaveLength(3));
});

test('there is no Delete when meta.can.delete is false', async () => {
  const record: ApiRecord = {
    ...RECORD,
    meta: { ...RECORD.meta, can: { ...RECORD.meta.can, delete: false } },
  };
  await open({ [GET_RECORD]: answer(record) });
  await flush();
  expect(screen.queryByRole('button', { name: 'Delete' })).toBeNull();
  expect(screen.getByRole('button', { name: 'Save' })).toBeTruthy();
});

test('create mode has no Delete', async () => {
  await seedFieldFiles(NEW);
  stubApi(createAnswers());
  renderEdit({ recordUrl: null, createUrl: CREATE_URL, className: CLASS_NAME });
  await screen.findByRole('textbox', { name: TITLE.title });
  await flush();
  expect(screen.queryByRole('button', { name: 'Delete' })).toBeNull();
  expect(screen.getByRole('button', { name: 'Save' })).toBeTruthy();
});

test('a confirmed Delete sends DELETE, clears the dirty flag, then calls onDeleted', async () => {
  let cleanWhenCalled = false;
  const onDeleted = vi.fn(() => {
    cleanWhenCalled = screen.queryByText('registry clean') !== null;
  });
  const { api, onSaved, titleBox } = await open(
    { [DELETE_RECORD]: () => new Response(null, { status: 204 }) },
    <RegistryProbe />,
    onDeleted,
  );
  fireEvent.change(titleBox, { target: { value: 'Typed title' } });
  expect(screen.getByText('registry dirty')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
  const dialog = await screen.findByRole('dialog');
  fireEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));
  await waitFor(() => expect(onDeleted).toHaveBeenCalledTimes(1));
  expect(onDeleted).toHaveBeenCalledWith();
  expect(cleanWhenCalled).toBe(true);
  const deletes = api.callsTo('DELETE', RECORD_URL);
  expect(deletes).toHaveLength(1);
  expect(deletes[0].body).toBeUndefined();
  expect(deletes[0].headers.get('X-SecurityID')).toBe(ROOT.csrfToken);
  expect(api.callsTo('PATCH', RECORD_URL)).toEqual([]);
  expect(onSaved).not.toHaveBeenCalled();
});

// user-event sends keyCode 0 and reactstrap closes on keyCode 27, so the key press is fired by hand
const pressEscape = () =>
  fireEvent.keyUp(document.activeElement!, { key: 'Escape', code: 'Escape', keyCode: 27 });

const waitForFocusInDialog = (dialog: HTMLElement) =>
  waitFor(() => expect(dialog.contains(document.activeElement)).toBe(true));

test('the delete dialog takes focus, and Cancel returns focus to the Delete button', async () => {
  const { api } = await open();
  const user = userEvent.setup();
  const deleteButton = screen.getByRole('button', { name: 'Delete' });
  await user.click(deleteButton);
  const dialog = await screen.findByRole('dialog');
  await waitForFocusInDialog(dialog);
  await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
  await waitFor(() => {
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(deleteButton);
  });
  expect(api.calls.filter((call) => call.method === 'DELETE')).toEqual([]);
});

test('Escape cancels the delete dialog and sends nothing', async () => {
  const onDeleted = vi.fn();
  const { api } = await open({}, undefined, onDeleted);
  const user = userEvent.setup();
  const deleteButton = screen.getByRole('button', { name: 'Delete' });
  await user.click(deleteButton);
  await waitForFocusInDialog(await screen.findByRole('dialog'));
  pressEscape();
  await waitFor(() => {
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(deleteButton);
  });
  expect(api.calls.filter((call) => call.method === 'DELETE')).toEqual([]);
  expect(onDeleted).not.toHaveBeenCalled();
});

test('the delete dialog close button cancels and sends nothing', async () => {
  const onDeleted = vi.fn();
  const { api } = await open({}, undefined, onDeleted);
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: 'Delete' }));
  const dialog = await screen.findByRole('dialog');
  await user.click(within(dialog).getByRole('button', { name: 'Close' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(api.calls.filter((call) => call.method === 'DELETE')).toEqual([]);
  expect(onDeleted).not.toHaveBeenCalled();
});

test('the delete dialog is named by its title', async () => {
  await open();
  fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
  expect(await screen.findByRole('dialog', { name: 'Delete record' })).toBeTruthy();
});

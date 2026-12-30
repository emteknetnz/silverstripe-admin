/* eslint-disable max-lines -- every case of text typed during a create, which one command runs */
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { flush } from '../../../esm/tests/shellHarness';
import {
  ROWS_URL,
  ROW_EDIT,
  ROW_SCHEMA_URL,
  ROW_URL,
  addButton,
  openAddDialog,
  openGrid,
} from './createTypingGridHarness';
import {
  LIST_PATH,
  NEW_PATH,
  POST_CREATE,
  RECORD_PATH,
  UNSAVED,
  expectNoQuestion,
  findOpenRecord,
  goBack,
  letCreateGo,
  openCreate,
  openRecord,
  waitForArrival,
  waitForPath,
  waitForPosts,
} from './createTypingHarness';
import {
  FAILED_TEXT,
  GET_SCHEMA,
  PATCH_RECORD,
  S1,
  STOCK,
  cannotSave,
  changedSchema,
  click,
  descriptionBox,
  failed,
  findAlertWith,
  findDescriptionBox,
  findTitleBox,
  patched,
  release,
  reply,
  saveButton,
  stored,
  titleBox,
  tokenAnswers,
  type,
  waitNotBusy,
} from './formEditTypingHarness';
import { inTurn, renderHeld } from './recordActionsHarness';
import {
  CREATED,
  CREATE_URL,
  NEW,
  RECORD_URL,
  VALIDATION,
  answer,
  createAnswers,
  defer,
  seedFieldFiles,
  stubApi,
} from './recordHarness';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const stockBox = () => screen.getByRole<HTMLInputElement>('spinbutton', { name: STOCK.title });
const clickSave = () => fireEvent.click(saveButton());

test('text typed in another field during a create is unsaved on the new record, and the next save sends it alone', async () => {
  const { api, held, router } = await openCreate({
    [GET_SCHEMA]: answer(stored('One from the server', '"n1"')),
    [PATCH_RECORD]: answer(patched('One from the server', '"n2"')),
  });
  type(titleBox(), 'One');
  clickSave();
  await waitForPosts(api);
  type(descriptionBox(), 'Typed later');
  await letCreateGo(held);
  await waitForArrival(router, 'One from the server');
  expect(api.callsTo('POST', CREATE_URL)[0].body).toStrictEqual({ Title: 'One' });
  await waitFor(() => expect(descriptionBox().value).toBe('Typed later'));
  expect(cannotSave()).toBe(false);
  expectNoQuestion();
  clickSave();
  await waitFor(() => expect(api.callsTo('PATCH', RECORD_URL)).toHaveLength(1));
  const [patch] = api.callsTo('PATCH', RECORD_URL);
  expect(patch.body).toStrictEqual({ Description: 'Typed later' });
  expect(patch.headers.get('If-Match')).toBe('"n1"');
  await waitNotBusy();
  expect(api.callsTo('PATCH', RECORD_URL)).toHaveLength(1);
  expect(api.callsTo('POST', CREATE_URL)).toHaveLength(1);
});

test('text typed in the sent field shows over the stored value, and putting the stored value back is clean', async () => {
  const { api, held, router } = await openCreate();
  type(titleBox(), 'One');
  clickSave();
  await waitForPosts(api);
  type(titleBox(), 'One two');
  await letCreateGo(held);
  await waitForArrival(router, 'One two');
  expect(cannotSave()).toBe(false);
  type(titleBox(), 'One');
  await waitFor(() => expect(cannotSave()).toBe(true));
  expect(api.callsTo('PATCH', RECORD_URL)).toHaveLength(0);
});

test('a create with nothing typed during it opens a clean form', async () => {
  const { api, held, router } = await openCreate();
  type(titleBox(), 'One');
  clickSave();
  await waitForPosts(api);
  await letCreateGo(held);
  await waitForArrival(router, 'One');
  await flush();
  expect(descriptionBox().value).toBe('The first record');
  expect(cannotSave()).toBe(true);
  expectNoQuestion();
  goBack();
  await waitForPath(router, LIST_PATH);
  expectNoQuestion();
});

test('a field that the new form lacks or shows read-only is dropped, and the other text stays', async () => {
  const changed = changedSchema('One', '"n1"');
  const { api, held, router } = await openCreate(
    { [GET_SCHEMA]: answer(changed), [PATCH_RECORD]: answer(patched('Newer', '"n2"')) },
    [changed],
  );
  type(titleBox(), 'One');
  clickSave();
  await waitForPosts(api);
  type(titleBox(), 'Newer');
  type(descriptionBox(), 'Typed text');
  type(stockBox(), '9');
  await letCreateGo(held);
  await waitForArrival(router, 'Newer');
  expect(descriptionBox().value).toBe('Stored text');
  expect(screen.queryByRole('spinbutton', { name: STOCK.title })).toBeNull();
  clickSave();
  await waitFor(() => expect(api.callsTo('PATCH', RECORD_URL)).toHaveLength(1));
  expect(api.callsTo('PATCH', RECORD_URL)[0].body).toStrictEqual({ Title: 'Newer' });
});

test('a create whose typed text is all dropped opens a clean form', async () => {
  const changed = changedSchema('One', '"n1"');
  const { api, held, router } = await openCreate({ [GET_SCHEMA]: answer(changed) }, [changed]);
  type(titleBox(), 'One');
  clickSave();
  await waitForPosts(api);
  type(descriptionBox(), 'Typed text');
  type(stockBox(), '9');
  await letCreateGo(held);
  await waitForArrival(router, 'One');
  await flush();
  expect(descriptionBox().value).toBe('Stored text');
  expect(cannotSave()).toBe(true);
  goBack();
  await waitForPath(router, LIST_PATH);
  expectNoQuestion();
});

test('a refused create keeps everything typed, and the retry sends it and hands over only what came after', async () => {
  const first = defer();
  const second = defer();
  const { api, router } = await openCreate({
    [POST_CREATE]: inTurn(
      () => first.pending,
      () => second.pending,
    ),
    [GET_SCHEMA]: answer(stored('x', '"n1"')),
  });
  type(titleBox(), 'x');
  clickSave();
  await waitForPosts(api);
  type(descriptionBox(), 'Typed during');
  await release(first, reply(VALIDATION, 422));
  await screen.findByText('Title is required');
  expect(router.state.location.pathname).toBe(NEW_PATH);
  expect(titleBox().value).toBe('x');
  expect(descriptionBox().value).toBe('Typed during');
  await waitNotBusy();
  clickSave();
  await waitForPosts(api, 2);
  expect(api.callsTo('POST', CREATE_URL)[1].body).toStrictEqual({
    Title: 'x',
    Description: 'Typed during',
  });
  type(titleBox(), 'xy');
  await release(second, reply(CREATED, 201));
  await waitForArrival(router, 'xy');
  expect(cannotSave()).toBe(false);
  expect(descriptionBox().value).toBe('The first record');
});

test('the typed text waits when the first read of the new record fails', async () => {
  const { api, held, router } = await openCreate({
    [GET_SCHEMA]: inTurn(failed, answer(stored('One', '"n1"'))),
  });
  type(titleBox(), 'One');
  clickSave();
  await waitForPosts(api);
  type(descriptionBox(), 'Typed later');
  await letCreateGo(held);
  await findAlertWith(FAILED_TEXT);
  goBack();
  await findOpenRecord();
  expectNoQuestion();
  openRecord();
  await waitForArrival(router, 'One');
  await waitFor(() => expect(descriptionBox().value).toBe('Typed later'));
  expect(cannotSave()).toBe(false);
});

test('a second visit to the new record does not bring the typed text back', async () => {
  const { api, held, router } = await openCreate();
  type(titleBox(), 'One');
  clickSave();
  await waitForPosts(api);
  type(descriptionBox(), 'Typed later');
  await letCreateGo(held);
  await waitForArrival(router, 'One');
  await waitFor(() => expect(descriptionBox().value).toBe('Typed later'));
  goBack();
  await screen.findByText(UNSAVED);
  click('Leave');
  await findOpenRecord();
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  openRecord();
  await findTitleBox();
  await findDescriptionBox();
  await flush();
  expect(descriptionBox().value).toBe('The first record');
  expect(cannotSave()).toBe(true);
});

test('an answer after the user left the create screen opens nothing and hands nothing over', async () => {
  const { api, held, router } = await openCreate();
  type(titleBox(), 'One');
  clickSave();
  await waitForPosts(api);
  type(descriptionBox(), 'Typed later');
  goBack();
  await screen.findByText(UNSAVED);
  click('Leave');
  await findOpenRecord();
  await letCreateGo(held);
  await flush();
  expect(router.state.location.pathname).toBe(LIST_PATH);
  await findOpenRecord();
  openRecord();
  await waitForPath(router, RECORD_PATH);
  await findTitleBox();
  await findDescriptionBox();
  await flush();
  expect(descriptionBox().value).toBe('The first record');
  expect(cannotSave()).toBe(true);
});

test('onSaved gets the text typed during a create', async () => {
  await seedFieldFiles(NEW);
  const held = defer();
  const api = stubApi({ ...createAnswers(), [POST_CREATE]: () => held.pending });
  const onSaved = vi.fn();
  renderHeld({ recordUrl: null, createUrl: CREATE_URL, onSaved });
  await findTitleBox();
  await findDescriptionBox();
  type(titleBox(), 'One');
  clickSave();
  await waitForPosts(api);
  type(descriptionBox(), 'Typed later');
  await release(held, reply(CREATED, 201));
  await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
  expect(onSaved).toHaveBeenCalledWith(CREATED, { Description: 'Typed later' });
});

test('onSaved gets an empty object in edit mode, also when text was typed during the save', async () => {
  await seedFieldFiles(S1);
  const held = defer();
  const api = stubApi({
    ...tokenAnswers(),
    [GET_SCHEMA]: inTurn(answer(S1), answer(stored('One', '"t3"'))),
    [PATCH_RECORD]: () => held.pending,
  });
  const onSaved = vi.fn<(...args: unknown[]) => void>();
  renderHeld({ recordUrl: RECORD_URL, onSaved });
  await findTitleBox();
  await findDescriptionBox();
  type(titleBox(), 'One');
  clickSave();
  await waitFor(() => expect(api.callsTo('PATCH', RECORD_URL)).toHaveLength(1));
  type(descriptionBox(), 'Typed later');
  await release(held, reply(patched('One', '"t2"')));
  await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
  expect(onSaved.mock.calls[0]?.[1]).toStrictEqual({});
  expect(descriptionBox().value).toBe('Typed later');
});

/** Adds a row and types `during` while the POST is held */
const sendNewRow = async (during: string | null, sent = 'Created row') => {
  const grid = await openGrid();
  const { dialog, titleBox: box } = await openAddDialog();
  fireEvent.change(box, { target: { value: sent } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(grid.api.callsTo('POST', ROWS_URL)).toHaveLength(1));
  if (during !== null) {
    fireEvent.change(box, { target: { value: during } });
  }
  const letGo = async () => {
    await act(async () => {
      grid.release();
      await Promise.resolve();
    });
  };
  return { ...grid, dialog, letGo };
};

const findEditDialog = async () => {
  const dialog = await screen.findByRole('dialog', { name: 'Edit Created row' });
  const box = await within(dialog).findByRole<HTMLInputElement>('textbox', { name: 'Title' });
  return { dialog, box };
};

const waitForNoDialog = () => waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

test('the Add dialog becomes the Edit dialog of the new child, with the text typed during the create', async () => {
  const { api, letGo } = await sendNewRow('Created row plus');
  await letGo();
  const { dialog, box } = await findEditDialog();
  await waitFor(() => expect(screen.getAllByRole('dialog')).toHaveLength(1));
  await waitFor(() => expect(box.value).toBe('Created row plus'));
  const save = within(dialog).getByRole('button', { name: 'Save' });
  expect(save.getAttribute('aria-disabled')).toBeNull();
  await waitFor(() => expect(dialog.contains(document.activeElement)).toBe(true));
  expect(within(dialog).queryAllByText('Parent')).toHaveLength(0);
  await waitFor(() => expect(api.callsTo('GET', ROWS_URL)).toHaveLength(2));
  fireEvent.click(save);
  await waitForNoDialog();
  const patches = api.callsTo('PATCH', ROW_URL);
  expect(patches).toHaveLength(1);
  expect(patches[0].body).toStrictEqual({ Title: 'Created row plus' });
  expect(patches[0].headers.get('If-Match')).toBe(ROW_EDIT.etag);
  await waitFor(() => expect(api.callsTo('GET', ROWS_URL)).toHaveLength(3));
  expect(document.activeElement).toBe(addButton());
  expect(api.calls.filter((call) => call.method === 'POST')).toHaveLength(1);
});

test('the Add dialog closes when nothing was typed during the create', async () => {
  const { api, letGo } = await sendNewRow(null);
  await letGo();
  await flush();
  await waitForNoDialog();
  expect(document.activeElement).toBe(addButton());
  expect(api.callsTo('GET', ROWS_URL)).toHaveLength(2);
  expect(api.callsTo('GET', ROW_SCHEMA_URL)).toHaveLength(0);
});

/** Clicks the close button and, when the dialog asks about its edits, chooses "Close" */
const closeDroppingEdits = async (dialog: HTMLElement) => {
  fireEvent.click(within(dialog).getByRole('button', { name: 'Close' }));
  const question = screen.queryByRole('dialog', { name: 'Unsaved changes' });
  if (question) {
    fireEvent.click(within(question).getByRole('button', { name: 'Close' }));
  }
  await waitForNoDialog();
};

test('closing the dialog that the Add dialog became sends nothing and gives focus back to Add', async () => {
  const { api, letGo } = await sendNewRow('Created row plus');
  await letGo();
  const { dialog } = await findEditDialog();
  await closeDroppingEdits(dialog);
  expect(document.activeElement).toBe(addButton());
  expect(api.callsTo('PATCH', ROW_URL)).toHaveLength(0);
  const next = await openAddDialog();
  expect(next.titleBox.value).toBe('');
});

test('an answer that comes after the Add dialog was closed opens no dialog', async () => {
  const { api, dialog, letGo } = await sendNewRow('B', 'A');
  await closeDroppingEdits(dialog);
  await letGo();
  await flush();
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(api.callsTo('GET', ROWS_URL)).toHaveLength(2);
  expect(api.callsTo('GET', ROW_SCHEMA_URL)).toHaveLength(0);
});

test('an answer to a closed Add dialog leaves the one opened since alone', async () => {
  const { api, dialog, letGo } = await sendNewRow('B', 'A');
  await closeDroppingEdits(dialog);
  const next = await openAddDialog();
  fireEvent.change(next.titleBox, { target: { value: 'Second' } });
  await letGo();
  await flush();
  const open = screen.getByRole('dialog', { name: 'Add Fields Row' });
  expect(within(open).getByRole<HTMLInputElement>('textbox', { name: 'Title' }).value).toBe(
    'Second',
  );
  expect(api.callsTo('GET', ROWS_URL)).toHaveLength(2);
  expect(api.callsTo('GET', ROW_SCHEMA_URL)).toHaveLength(0);
  expect(api.calls.filter((call) => call.method === 'POST')).toHaveLength(1);
});
